package com.zhoubibi.emall.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zhoubibi.emall.entity.*;
import com.zhoubibi.emall.dto.order.CreateOrderItemRequest;
import com.zhoubibi.emall.dto.order.CreateOrderRequest;
import com.zhoubibi.emall.mapper.*;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;

@Service
public class OrderService {
    private static final BigDecimal SHIPPING_FEE = new BigDecimal("10.00");
    private static final BigDecimal FREE_SHIPPING_THRESHOLD = new BigDecimal("99.00");
    private static final String IDEMPOTENCY_PREFIX = "order:idempotency:";

    private final AddressMapper addressMapper;
    private final OrderMapper orderMapper;
    private final OrderItemMapper itemMapper;
    private final ProductMapper productMapper;
    private final SkuMapper skuMapper;
    private final UserCouponMapper userCouponMapper;
    private final CouponMapper couponMapper;
    private final StringRedisTemplate redisTemplate;
    private final OrderStatusPolicy statusPolicy;

    public OrderService(
            OrderMapper orderMapper,
            OrderItemMapper itemMapper,
            ProductMapper productMapper,
            SkuMapper skuMapper,
            UserCouponMapper userCouponMapper,
            CouponMapper couponMapper,
            StringRedisTemplate redisTemplate,
            OrderStatusPolicy statusPolicy, AddressMapper addressMapper) {
        this.addressMapper = addressMapper;
        this.orderMapper = orderMapper;
        this.itemMapper = itemMapper;
        this.productMapper = productMapper;
        this.skuMapper = skuMapper;
        this.userCouponMapper = userCouponMapper;
        this.couponMapper = couponMapper;
        this.redisTemplate = redisTemplate;
        this.statusPolicy = statusPolicy;
    }

    @Transactional
    @CacheEvict(value = "productList", allEntries = true)
    public CreatedOrder createOrder(CreateOrderRequest request, Long userId, String idempotencyKey) {
        return place(request, userId, idempotencyKey, null, null);
    }

    @Transactional
    @CacheEvict(value = "productList", allEntries = true)
    public CreatedOrder createConfirmed(CreateOrderRequest request, Long userId, String previewId, String fingerprint) {
        return place(request, userId, "mcp_" + previewId, previewId, fingerprint);
    }

    private CreatedOrder place(CreateOrderRequest request, Long userId, String idempotencyKey,
                               String previewId, String expected) {
        validateIdempotencyKey(idempotencyKey);
        String redisKey = IDEMPOTENCY_PREFIX + userId + (previewId == null ? ":" : ":confirmed:") + idempotencyKey;
        String existing = redisTemplate.opsForValue().get(redisKey);
        if (existing != null && !"PROCESSING".equals(existing)) {
            Order existingOrder = orderMapper.selectById(Long.valueOf(existing));
            if (existingOrder == null || !Objects.equals(existingOrder.getUserId(), userId)) {
                redisTemplate.delete(redisKey);
                throw new ResponseStatusException(HttpStatus.CONFLICT, "幂等记录异常，请重新提交");
            }
            return new CreatedOrder(existingOrder.getId(), existingOrder.getTotalAmount());
        }
        Boolean acquired = redisTemplate.opsForValue().setIfAbsent(redisKey, "PROCESSING", Duration.ofMinutes(10));
        if (!Boolean.TRUE.equals(acquired)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "订单正在处理中，请勿重复提交");
        }

        AtomicReference<Long> committedOrderId = new AtomicReference<>();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                redisTemplate.opsForValue().set(redisKey, String.valueOf(committedOrderId.get()), Duration.ofHours(24));
            }

            @Override
            public void afterCompletion(int status) {
                if (status != TransactionSynchronization.STATUS_COMMITTED) redisTemplate.delete(redisKey);
            }
        });

        LocalDateTime now = LocalDateTime.now().withNano(0);
        Quote quote = calculate(request, userId, now, false, true);
        if (expected != null && !expected.equals(quote.fingerprint())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "商品、价格、优惠或地址已变化，请重新试算并确认");
        }
        if (quote.couponId() != null && userCouponMapper.consume(quote.couponId(), userId) != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "优惠券已被使用，请重新试算");
        }
        List<OrderItem> snapshots = quote.items();
        Set<Long> affectedProducts = new HashSet<>();
        for (OrderItem item : snapshots) {
            if (skuMapper.deductStock(item.getSkuId(), item.getProductCount()) != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "库存不足，请刷新后重试");
            }

            affectedProducts.add(item.getProductId());
        }
        // 同一活动跨规格共享限量，锁定商品后一次扣减。
        quote.remainingPromo().forEach((id, remaining) -> {
            UpdateWrapper<Product> update = new UpdateWrapper<>();
            update.eq("id", id);
            if (remaining == 0) {
                update.setSql("promo_price = NULL, promo_stock = NULL, promo_sku_id = NULL, promo_start_time = NULL, promo_end_time = NULL");
            } else {
                update.set("promo_stock", remaining);
            }
            productMapper.update(null, update);
        });

        Order order = new Order();
        order.setUserId(userId);
        order.setUserCouponId(quote.couponId());
        order.setOrderSn(UUID.randomUUID().toString().replace("-", ""));
        order.setTotalAmount(quote.total());
        order.setMcpPreviewId(previewId);
        if (quote.address() != null) {
            Address address = quote.address();
            order.setReceiverName(address.getReceiverName());
            order.setReceiverPhone(address.getReceiverPhone());
            order.setDeliveryAddress(region(address) + Objects.toString(address.getDetailAddress(), ""));
        }
        order.setStatus(OrderStatusPolicy.PENDING_PAYMENT);
        order.setProductId(snapshots.getFirst().getProductId());
        order.setCommentStatus(0);
        order.setCreateTime(now);
        orderMapper.insert(order);

        for (OrderItem item : snapshots) {
            item.setOrderId(order.getId());
            itemMapper.insert(item);
        }
        affectedProducts.forEach(this::syncProductStock);
        committedOrderId.set(order.getId());
        return new CreatedOrder(order.getId(), order.getTotalAmount());
    }

    @Transactional
    @CacheEvict(value = "productList", allEntries = true)
    public void changeStatus(Order order, int targetStatus, boolean admin) {
        int currentStatus = order.getStatus();
        statusPolicy.validateTransition(currentStatus, targetStatus, admin);
        if (orderMapper.updateStatusIfCurrent(order.getId(), currentStatus, targetStatus) != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "订单状态已变化，请刷新后重试");
        }
        if (statusPolicy.shouldRestoreInventory(currentStatus, targetStatus)) {
            restoreInventory(order.getId());
            releaseCoupon(order);
        }
    }

    @Transactional
    public void deleteOrder(Order order) {
        if (!statusPolicy.canDelete(order.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "只能删除已完成、已取消或已退款的订单");
        }
        itemMapper.delete(new QueryWrapper<OrderItem>().eq("order_id", order.getId()));
        orderMapper.deleteById(order.getId());
    }

    @Scheduled(fixedRate = 60000)
    public void cancelExpiredOrders() {
        LocalDateTime threshold = LocalDateTime.now().minusMinutes(30);
        List<Order> expiredOrders = orderMapper.selectList(
                new QueryWrapper<Order>()
                        .eq("status", OrderStatusPolicy.PENDING_PAYMENT)
                        .le("create_time", threshold)
        );
        for (Order order : expiredOrders) {
            try {
                changeStatus(order, OrderStatusPolicy.CANCELLED, true);
            } catch (Exception ignored) {
                // Ignore if concurrent operation changed order status
            }
        }
    }

    Quote preview(CreateOrderRequest request, long userId, boolean autoCoupon) {
        return calculate(request, userId, LocalDateTime.now().withNano(0), autoCoupon, false);
    }

    private Quote calculate(CreateOrderRequest request, long userId, LocalDateTime now, boolean autoCoupon, boolean commit) {
        List<OrderItem> snapshots = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;

        Set<Long> skuIds = new HashSet<>();
        Map<Long, Integer> promoCounts = new HashMap<>();
        Map<Long, Integer> remainingPromo = new HashMap<>();
        for (CreateOrderItemRequest submittedItem : request.items()) {
            if (!skuIds.add(submittedItem.skuId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请合并同一规格的购买数量");
            }
            Sku sku = commit ? skuMapper.lockById(submittedItem.skuId()) : skuMapper.selectById(submittedItem.skuId());
            if (sku == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "商品规格不存在");
            Product product = commit ? productMapper.lockById(sku.getProductId()) : productMapper.selectById(sku.getProductId());
            if (product == null || product.getStatus() == null || product.getStatus() != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "商品已下架或不存在");
            }

            if (sku.getStock() == null || sku.getStock() < submittedItem.productCount()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "规格库存不足，请重新选择");
            }
            boolean isPromo = isPromoApplicable(product, sku, now);
            if (isPromo && product.getPromoStock() != null) {
                int count = promoCounts.merge(product.getId(), submittedItem.productCount(), Integer::sum);
                remainingPromo.put(product.getId(), product.getPromoStock() - count);
                if (product.getPromoStock() < count) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "⚡ 该商品秒杀限量库存不足，当前仅剩 " + product.getPromoStock() + " 件！");
                }
            }

            BigDecimal unitPrice = isPromo ? product.getPromoPrice() : sku.getPrice();
            if (unitPrice == null || unitPrice.signum() < 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "商品价格配置异常");
            }

            OrderItem snapshot = new OrderItem();
            snapshot.setProductId(product.getId());
            snapshot.setSkuId(sku.getId());
            snapshot.setProductName(product.getName() + " (" + sku.getSpecName() + ")");
            snapshot.setProductPrice(unitPrice.setScale(2, RoundingMode.HALF_UP));
            snapshot.setProductCount(submittedItem.productCount());
            snapshots.add(snapshot);
            subtotal = subtotal.add(unitPrice.multiply(BigDecimal.valueOf(submittedItem.productCount())));
        }

        BigDecimal shippingFee = subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0
                ? BigDecimal.ZERO
                : SHIPPING_FEE;
        Long couponId = autoCoupon && request.userCouponId() == null
                ? userCouponMapper.bestCoupon(userId, now, subtotal, subtotal.add(shippingFee)) : request.userCouponId();
        Coupon coupon = validateCoupon(couponId, userId, subtotal, now);
        BigDecimal discount = coupon == null ? BigDecimal.ZERO : coupon.getDiscountAmount();
        BigDecimal total = subtotal.add(shippingFee).subtract(discount)
                .max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        Address address = null;
        if (request.addressId() != null) {
            address = addressMapper.selectOne(new QueryWrapper<Address>().eq("user_id", userId)
                    .eq("id", request.addressId()).last(commit ? "FOR UPDATE" : "LIMIT 1"));
            if (address == null) throw new ResponseStatusException(HttpStatus.CONFLICT, "收货地址不可用，请重新选择");
        }
        return new Quote(snapshots, subtotal, shippingFee, discount, total, couponId, coupon, address, remainingPromo);
    }

    static String region(Address address) {
        return Objects.toString(address.getProvince(), "") + Objects.toString(address.getCity(), "")
                + Objects.toString(address.getRegion(), "");
    }

    record Quote(List<OrderItem> items, BigDecimal subtotal, BigDecimal shipping, BigDecimal discount,
                 BigDecimal total, Long couponId, Coupon coupon, Address address, Map<Long, Integer> remainingPromo) {
        // 仅缓存摘要，完整地址不进入模型、聊天记录或试算缓存。
        String fingerprint() {
            try {
                var data = Arrays.asList(items, subtotal, shipping, discount, total, couponId, coupon, address);
                byte[] bytes = JSON.writeValueAsBytes(data);
                return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
            } catch (NoSuchAlgorithmException | JsonProcessingException e) {
                throw new IllegalStateException("订单试算摘要生成失败", e);
            }
        }
        private static final ObjectMapper JSON = new ObjectMapper().findAndRegisterModules();
    }

    private Coupon validateCoupon(Long userCouponId, Long userId, BigDecimal subtotal, LocalDateTime now) {
        if (userCouponId == null) return null;
        UserCoupon userCoupon = userCouponMapper.selectById(userCouponId);
        if (userCoupon == null || !Objects.equals(userCoupon.getUserId(), userId)
                || !Objects.equals(userCoupon.getStatus(), 0)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "优惠券不可用");
        }
        Coupon coupon = couponMapper.selectById(userCoupon.getCouponId());
        if (coupon == null || coupon.getEndTime() == null || now.isAfter(coupon.getEndTime())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "优惠券已过期");
        }
        if (coupon.getMinAmount() == null || subtotal.compareTo(coupon.getMinAmount()) < 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "订单金额未达到优惠券使用门槛");
        }
        if (coupon.getDiscountAmount() == null || coupon.getDiscountAmount().signum() < 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "优惠券配置异常");
        }
        return coupon;
    }

    public boolean isPromoApplicable(Product product, Sku sku, LocalDateTime now) {
        if (product.getPromoPrice() == null
                || product.getPromoStartTime() == null
                || product.getPromoEndTime() == null
                || now.isBefore(product.getPromoStartTime())
                || now.isAfter(product.getPromoEndTime())) {
            return false;
        }
        if (product.getPromoSkuId() != null && !Objects.equals(product.getPromoSkuId(), sku.getId())) {
            return false;
        }
        if (product.getPromoStock() != null && product.getPromoStock() <= 0) {
            return false;
        }
        return true;
    }

    private void restoreInventory(Long orderId) {
        List<OrderItem> items = itemMapper.selectList(new QueryWrapper<OrderItem>().eq("order_id", orderId));
        Set<Long> affectedProducts = new HashSet<>();
        for (OrderItem item : items) {
            if (skuMapper.restoreStock(item.getSkuId(), item.getProductCount()) != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "库存恢复失败");
            }
            affectedProducts.add(item.getProductId());
        }
        affectedProducts.forEach(this::syncProductStock);
    }

    private void releaseCoupon(Order order) {
        if (order.getUserCouponId() == null) return;
        UserCoupon userCoupon = userCouponMapper.selectById(order.getUserCouponId());
        if (userCoupon == null || !Objects.equals(userCoupon.getUserId(), order.getUserId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "优惠券归属异常，取消失败");
        }
        Coupon coupon = couponMapper.selectById(userCoupon.getCouponId());
        int targetStatus = coupon != null && coupon.getEndTime() != null
                && !LocalDateTime.now().isAfter(coupon.getEndTime()) ? 0 : 2;
        if (userCouponMapper.release(userCoupon.getId(), order.getUserId(), targetStatus) != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "优惠券退回失败");
        }
    }

    private void syncProductStock(Long productId) {
        List<Sku> skus = skuMapper.selectList(new QueryWrapper<Sku>().eq("product_id", productId));
        int totalStock = skus.stream().mapToInt(sku -> sku.getStock() == null ? 0 : sku.getStock()).sum();
        Product product = new Product();
        product.setId(productId);
        product.setStock(totalStock);
        productMapper.updateById(product);
    }

    private void validateIdempotencyKey(String key) {
        if (key == null || !key.matches("^[A-Za-z0-9_-]{16,64}$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "缺少有效的幂等键");
        }
    }

    public record CreatedOrder(Long orderId, BigDecimal totalAmount) {}
}
