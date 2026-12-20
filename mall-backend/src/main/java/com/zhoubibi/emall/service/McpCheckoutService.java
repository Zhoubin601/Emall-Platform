package com.zhoubibi.emall.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zhoubibi.emall.dto.order.CreateOrderRequest;
import com.zhoubibi.emall.entity.*;
import com.zhoubibi.emall.mapper.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class McpCheckoutService {
    private final OrderService orders;
    private final AddressMapper addresses;
    private final OrderMapper orderMapper;
    private final OrderItemMapper items;
    private final StringRedisTemplate redis;
    private final ObjectMapper json;

    private record Preview(CreateOrderRequest request, String fingerprint, Map<String, String> summary) {}
    private static final Duration TTL = Duration.ofMinutes(5);

    private List<Address> ownedAddresses(long user) {
        return addresses.selectList(new QueryWrapper<Address>().eq("user_id", user)
                .orderByDesc("is_default").orderByAsc("id"));
    }

    private static String masked(Address address) {
        String phone = address.getReceiverPhone();
        String name = address.getReceiverName();
        return (name.isBlank() ? "" : name.substring(0, name.offsetByCodePoints(0, 1))) + "** · "
                + OrderService.region(address) + " · " + (phone.length() < 8 ? "****"
                : phone.substring(0, 3) + "****" + phone.substring(phone.length() - 4));
    }

    public Map<String, String> listAddresses(long user) {
        var rows = ownedAddresses(user);
        if (rows.isEmpty()) return Map.of("message", "请先添加收货地址。", "path", "/address");
        return Map.of("message", rows.stream().map(row -> "地址 ID " + row.getId() + " · " + masked(row)
                + (Integer.valueOf(1).equals(row.getIsDefault()) ? "（默认）" : "")).collect(Collectors.joining("\n")));
    }

    public Map<String, String> preview(long user, CreateOrderRequest request) {
        Long addressId = request.addressId();
        if (addressId == null) {
            var rows = ownedAddresses(user);
            if (rows.isEmpty()) return listAddresses(user);
            var defaults = rows.stream().filter(a -> Integer.valueOf(1).equals(a.getIsDefault())).toList();
            if (rows.size() > 1 && defaults.size() != 1) throw conflict("请先让用户选定一个收货地址");
            addressId = (rows.size() == 1 ? rows : defaults).getFirst().getId();
        }
        boolean auto = request.userCouponId() == null;
        Long coupon = Long.valueOf(0).equals(request.userCouponId()) ? null : request.userCouponId();
        var quote = orders.preview(new CreateOrderRequest(coupon, request.items(), addressId), user, auto);
        var summary = new LinkedHashMap<String, String>();
        summary.put("商品与规格", lines(quote.items()));
        summary.put("商品小计", "¥" + quote.subtotal());
        summary.put("优惠券", quote.coupon() == null ? "不使用" :
                quote.coupon().getName() + "（领券记录 " + quote.couponId() + "） −¥" + quote.discount());
        summary.put("运费", "¥" + quote.shipping());
        summary.put("收货地址", masked(quote.address()) + "（地址 " + addressId + "）");
        summary.put("实际应付", "¥" + quote.total());
        summary.put("操作", "创建待付款订单，确认后请到商城付款");
        var resolved = new CreateOrderRequest(quote.couponId(), request.items(), addressId);
        String id = UUID.randomUUID().toString();
        try {
            redis.opsForValue().set(key(user, id), json.writeValueAsString(
                    new Preview(resolved, quote.fingerprint(), summary)), TTL);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("无法保存订单试算", e);
        }
        return Map.of("message", summary.entrySet().stream().map(e -> e.getKey() + "：" + e.getValue())
                .collect(Collectors.joining("\n")) + "\n试算有效期 5 分钟，尚未下单。previewId=" + id);
    }

    private static String lines(List<OrderItem> rows) {
        return rows.stream().map(row -> row.getProductName() + " × " + row.getProductCount()
                + " 件（单价 ¥" + row.getProductPrice() + "）").collect(Collectors.joining("\n"));
    }

    private static String key(long user, String id) {
        return "order:preview:" + user + ":" + id;
    }

    private Preview load(long user, String id) {
        String data = redis.opsForValue().get(key(user, id));
        if (data == null) throw conflict("订单试算不存在或已过期，请重新试算并确认");
        try {
            return json.readValue(data, Preview.class);
        } catch (JsonProcessingException e) {
            throw conflict("订单试算已失效，请重新试算");
        }
    }

    public Map<String, String> summary(long user, String tool, String id) {
        if ("emall_create_order".equals(tool)) {
            if (existing(user, id) != null) throw conflict("该试算已提交，请查看商城订单");
            return load(user, id).summary();
        }
        if (!"emall_cancel_order".equals(tool)) throw conflict("不支持的操作");
        Order order = orderMapper.selectOne(new QueryWrapper<Order>().eq("user_id", user).eq("order_sn", id));
        if (order == null) throw conflict("在当前商城账号下未找到该订单");
        if (!Objects.equals(order.getStatus(), OrderStatusPolicy.PENDING_PAYMENT)) {
            throw conflict("仅待付款订单可取消。已付款或已发货订单可另行申请退款。");
        }
        var summary = new LinkedHashMap<String, String>();
        summary.put("订单编号", order.getOrderSn());
        summary.put("商品与规格", lines(items.selectList(new QueryWrapper<OrderItem>().eq("order_id", order.getId()))));
        summary.put("订单金额", "¥" + order.getTotalAmount());
        summary.put("当前状态", "待付款");
        summary.put("取消影响", order.getUserCouponId() == null ? "恢复商品库存" : "恢复商品库存，按有效期退回优惠券");
        return summary;
    }

    private Order existing(long user, String id) {
        return orderMapper.selectOne(new QueryWrapper<Order>().eq("user_id", user).eq("mcp_preview_id", id));
    }

    public Map<String, String> create(long user, String id) {
        Order order = existing(user, id);
        if (order == null) {
            Preview preview = load(user, id);
            var result = orders.createConfirmed(preview.request(), user, id, preview.fingerprint());
            // 事务已提交。重复请求通过数据库唯一索引回查，删除订单也不能复用旧凭证。
            redis.delete(key(user, id));
            order = orderMapper.selectById(result.orderId());
            if (order == null || !id.equals(order.getMcpPreviewId()) || !Objects.equals(order.getUserId(), user)) {
                throw conflict("订单回执异常，请先查询订单");
            }
        }
        boolean pending = Objects.equals(order.getStatus(), OrderStatusPolicy.PENDING_PAYMENT);
        return Map.of("message", "订单 " + order.getOrderSn() + " 已创建，金额 ¥" + order.getTotalAmount()
                        + (pending ? "，状态为待付款。" : "，已不处于待付款状态，请查看当前进度。"),
                "path", "/orders?orderSn=" + order.getOrderSn(), "label", pending ? "前往付款" : "查看订单");
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
