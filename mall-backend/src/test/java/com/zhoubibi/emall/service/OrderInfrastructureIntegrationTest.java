package com.zhoubibi.emall.service;

import com.zhoubibi.emall.controller.ProductController;
import com.zhoubibi.emall.dto.order.CreateOrderItemRequest;
import com.zhoubibi.emall.dto.order.CreateOrderRequest;
import com.zhoubibi.emall.mapper.SkuMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;
import org.testcontainers.utility.DockerImageName;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Testcontainers
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@SpringBootTest(properties = {
        "security.jwt.secret=integration-test-secret-key-at-least-32-characters",
        "security.jwt.expiration-ms=3600000",
        "spring.cache.type=redis",
        "debug=false",
        "logging.level.root=WARN",
        "spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration",
        "mybatis-plus.configuration.log-impl=org.apache.ibatis.logging.nologging.NoLoggingImpl"
})
class OrderInfrastructureIntegrationTest {
    private static final Long USER_ID = 7L;

    @Container
    static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.0.36")
            .withDatabaseName("emall_integration")
            .withUsername("emall")
            .withPassword("emall-test-password");

    @Container
    static final GenericContainer<?> REDIS = new GenericContainer<>(
            DockerImageName.parse("redis:7.0-alpine"))
            .withExposedPorts(6379);

    @DynamicPropertySource
    static void registerInfrastructure(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("spring.data.redis.host", REDIS::getHost);
        registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
        registry.add("storage.upload-dir",
                () -> System.getProperty("java.io.tmpdir") + "/emall-integration-uploads");
    }

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private SkuMapper skuMapper;

    @Autowired
    private OrderService orderService;

    @Autowired
    private McpCheckoutService checkout;

    @Autowired
    private com.zhoubibi.emall.mapper.OrderMapper orders;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Autowired
    private ProductController productController;

    @BeforeEach
    void resetInfrastructure() {
        jdbcTemplate.update("DELETE FROM ums_address");
        jdbcTemplate.update("DELETE FROM oms_order_item");
        jdbcTemplate.update("DELETE FROM oms_order");
        jdbcTemplate.update("DELETE FROM sms_user_coupon");
        jdbcTemplate.update("DELETE FROM sms_coupon");
        jdbcTemplate.update("DELETE FROM pms_sku");
        jdbcTemplate.update("DELETE FROM pms_product");
        redisTemplate.execute((RedisCallback<Void>) connection -> {
            connection.serverCommands().flushDb();
            return null;
        });
    }

    @Test
    void productCacheIgnoresEntriesWrittenBeforeThePackageRename() {
        String legacyKey = "productList::null_null_null_false";
        redisTemplate.opsForValue().set(legacyKey, "legacy payload");
        insertProduct(9L, 5);

        var products = productController.getProductList(null, null, null, false);
        assertThat(products).hasSize(1);
        assertThat(redisTemplate.opsForValue().get("com.zhoubibi.emall:" + legacyKey))
                .contains("com.zhoubibi.emall.entity.Product");
        assertThat(productController.getProductList(null, null, null, false)).isEqualTo(products);
        assertThat(redisTemplate.opsForValue().get(legacyKey)).isEqualTo("legacy payload");
    }

    @Test
    void flywayCreatesTheCompleteSchemaFromAnEmptyDatabase() {
        assertThat(jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM information_schema.tables
                WHERE table_schema = DATABASE()
                  AND table_name IN (
                    'cms_ad', 'cms_feedback', 'cms_notice',
                    'oms_order', 'oms_order_item',
                    'pms_category', 'pms_comment', 'pms_favorite',
                    'pms_hot_search', 'pms_product', 'pms_sku',
                    'sms_coupon', 'sms_user_coupon', 'sys_user',
                    'ums_address', 'ums_user'
                  )
                """, Integer.class)).isEqualTo(16);
        assertThat(jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM flyway_schema_history
                WHERE success = 1 AND version IN ('0', '1')
                """, Integer.class)).isEqualTo(2);
        assertThat(jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM information_schema.columns
                WHERE table_schema = DATABASE()
                  AND table_name = 'oms_order'
                  AND column_name = 'user_coupon_id'
                """, Integer.class)).isOne();
        assertThat(jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM information_schema.statistics
                WHERE table_schema = DATABASE()
                  AND table_name = 'oms_order'
                  AND index_name IN ('uk_oms_order_sn', 'idx_oms_order_user_coupon_id')
                """, Integer.class)).isEqualTo(2);
    }

    @Test
    void conditionalStockUpdateAllowsOnlyOneConcurrentBuyer() throws Exception {
        insertProduct(9L, 5);
        insertSku(3L, 9L, new BigDecimal("100.00"), 5);

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        Callable<Integer> deduction = () -> {
            ready.countDown();
            assertThat(start.await(10, TimeUnit.SECONDS)).isTrue();
            return skuMapper.deductStock(3L, 4);
        };

        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            Future<Integer> first = executor.submit(deduction);
            Future<Integer> second = executor.submit(deduction);
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();

            assertThat(first.get(10, TimeUnit.SECONDS) + second.get(10, TimeUnit.SECONDS))
                    .isEqualTo(1);
            assertThat(stockOf(3L)).isEqualTo(1);
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void failedOrderRollsBackCouponStockAndRedisIdempotencyKey() {
        insertProduct(9L, 5);
        insertSku(3L, 9L, new BigDecimal("100.00"), 5);
        insertSku(4L, 9L, new BigDecimal("50.00"), 0);
        insertCoupon(12L);
        String idempotencyKey = "integration-rollback-key-0001";

        CreateOrderRequest request = new CreateOrderRequest(12L, List.of(
                new CreateOrderItemRequest(3L, 2),
                new CreateOrderItemRequest(4L, 1)));

        assertThatThrownBy(() -> orderService.createOrder(request, USER_ID, idempotencyKey))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));

        assertThat(stockOf(3L)).isEqualTo(5);
        assertThat(stockOf(4L)).isZero();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT status FROM sms_user_coupon WHERE id = 12", Integer.class)).isZero();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT use_time FROM sms_user_coupon WHERE id = 12", LocalDateTime.class)).isNull();
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM oms_order", Integer.class))
                .isZero();
        assertThat(redisTemplate.hasKey(redisKey(idempotencyKey))).isFalse();
    }

    @Test
    void committedOrderPersistsSnapshotAndRedisIdempotencyResult() {
        insertProduct(9L, 5);
        insertSku(3L, 9L, new BigDecimal("100.00"), 5);
        String idempotencyKey = "integration-success-key-0001";

        OrderService.CreatedOrder created = orderService.createOrder(
                new CreateOrderRequest(null,
                        List.of(new CreateOrderItemRequest(3L, 2))),
                USER_ID,
                idempotencyKey);

        assertThat(created.totalAmount()).isEqualByComparingTo("200.00");
        assertThat(stockOf(3L)).isEqualTo(3);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT stock FROM pms_product WHERE id = 9", Integer.class)).isEqualTo(3);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT product_name FROM oms_order_item WHERE order_id = ?",
                String.class,
                created.orderId())).isEqualTo("集成测试商品 (默认规格)");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT product_price FROM oms_order_item WHERE order_id = ?",
                BigDecimal.class,
                created.orderId())).isEqualByComparingTo("100.00");
        assertThat(redisTemplate.opsForValue().get(redisKey(idempotencyKey)))
                .isEqualTo(String.valueOf(created.orderId()));
        Long ttl = redisTemplate.getExpire(redisKey(idempotencyKey), TimeUnit.SECONDS);
        assertThat(ttl).isNotNull().isPositive().isLessThanOrEqualTo(DurationSeconds.ONE_DAY);
    }

    private String preview() {
        var request = new CreateOrderRequest(null, List.of(new CreateOrderItemRequest(3L, 1)));
        String message = checkout.preview(USER_ID, request).get("message");
        assertThat(message).contains("¥80.00", "138****5678").doesNotContain("13812345678", "示例路");
        return message.split("previewId=")[1];
    }

    private void seedCheckout() {
        insertProduct(9L, 5);
        insertSku(3L, 9L, new BigDecimal("100.00"), 5);
        insertCoupon(12L);
        jdbcTemplate.update("""
                INSERT INTO ums_address (id,user_id,receiver_name,receiver_phone,city,detail_address,is_default)
                VALUES (8,7,'林先生','13812345678','上海','示例路',1)
                """);
    }

    @Test
    void checkoutUsesOnePrivateQuoteAndCancelRestoresExactlyOnce() {
        seedCheckout();
        String quote = preview();
        assertThat(stockOf(3L)).isEqualTo(5);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM sms_user_coupon", Integer.class)).isZero();
        assertThatThrownBy(() -> checkout.create(99L, quote)).isInstanceOf(ResponseStatusException.class);
        var result = checkout.create(USER_ID, quote);
        assertThat(checkout.create(USER_ID, quote)).isEqualTo(result);
        assertThat(stockOf(3L)).isEqualTo(4);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM sms_user_coupon", Integer.class)).isOne();
        assertThat(jdbcTemplate.queryForObject("SELECT delivery_address FROM oms_order", String.class)).isEqualTo("上海示例路");
        var order = orders.selectOne(null);
        assertThat(result.get("path")).isEqualTo("/orders?orderSn=" + order.getOrderSn());
        orderService.changeStatus(order, OrderStatusPolicy.CANCELLED, false);
        assertThatThrownBy(() -> orderService.changeStatus(order, OrderStatusPolicy.CANCELLED, false))
                .isInstanceOf(ResponseStatusException.class);
        assertThat(stockOf(3L)).isEqualTo(5);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM sms_user_coupon", Integer.class)).isZero();
    }

    @Test
    void failedCouponReleaseRollsBackCancellationAndStockRestoration() {
        seedCheckout();
        checkout.create(USER_ID, preview());
        var order = orders.selectOne(null);
        jdbcTemplate.update("UPDATE sms_user_coupon SET status=2 WHERE id=12");
        assertThatThrownBy(() -> orderService.changeStatus(order, OrderStatusPolicy.CANCELLED, false))
                .isInstanceOf(ResponseStatusException.class);
        assertThat(orders.selectById(order.getId()).getStatus()).isEqualTo(OrderStatusPolicy.PENDING_PAYMENT);
        assertThat(stockOf(3L)).isEqualTo(4);
        assertThat(jdbcTemplate.queryForObject("SELECT stock FROM pms_product WHERE id=9", Integer.class)).isEqualTo(4);
    }

    @Test
    void paymentWinningTheRacePreventsCancellationAndKeepsStockReserved() {
        seedCheckout();
        checkout.create(USER_ID, preview());
        var pending = orders.selectOne(null);
        orderService.changeStatus(pending, OrderStatusPolicy.PAID, false);
        assertThatThrownBy(() -> orderService.changeStatus(pending, OrderStatusPolicy.CANCELLED, false))
                .isInstanceOf(ResponseStatusException.class);
        assertThat(orders.selectById(pending.getId()).getStatus()).isEqualTo(OrderStatusPolicy.PAID);
        assertThat(stockOf(3L)).isEqualTo(4);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM sms_user_coupon", Integer.class)).isOne();
    }

    @Test
    void invalidatesExpiredChangedAndSoldOutQuotesWithoutConsumingResources() {
        seedCheckout();
        String id = preview();
        redisTemplate.delete("order:preview:" + USER_ID + ":" + id);
        assertThatThrownBy(() -> checkout.create(USER_ID, id)).isInstanceOf(ResponseStatusException.class);
        for (String change : List.of("UPDATE ums_address SET detail_address='另一个地址'",
                "UPDATE sms_coupon SET discount_amount=19", "UPDATE pms_sku SET price=101",
                "UPDATE pms_sku SET stock=0")) {
            seedOriginalValues();
            String current = preview();
            jdbcTemplate.update(change);
            assertThatThrownBy(() -> checkout.create(USER_ID, current)).isInstanceOf(ResponseStatusException.class);
            assertThat(orders.selectCount(null)).isZero();
            assertThat(jdbcTemplate.queryForObject("SELECT status FROM sms_user_coupon", Integer.class)).isZero();
        }
    }

    private void seedOriginalValues() {
        jdbcTemplate.update("UPDATE ums_address SET detail_address='示例路'");
        jdbcTemplate.update("UPDATE sms_coupon SET discount_amount=20");
        jdbcTemplate.update("UPDATE pms_sku SET price=100, stock=5");
    }

    private void insertProduct(long id, int stock) {
        jdbcTemplate.update("""
                INSERT INTO pms_product
                    (id, name, price, stock, status, sales, create_time)
                VALUES (?, '集成测试商品', 100.00, ?, 1, 0, NOW())
                """, id, stock);
    }

    private void insertSku(long id, long productId, BigDecimal price, int stock) {
        jdbcTemplate.update("""
                INSERT INTO pms_sku (id, product_id, spec_name, price, stock)
                VALUES (?, ?, '默认规格', ?, ?)
                """, id, productId, price, stock);
    }

    private void insertCoupon(long userCouponId) {
        jdbcTemplate.update("""
                INSERT INTO sms_coupon
                    (id, name, min_amount, discount_amount, end_time, create_time)
                VALUES (5, '集成测试优惠券', 100.00, 20.00, DATE_ADD(NOW(), INTERVAL 1 DAY), NOW())
                """);
        jdbcTemplate.update("""
                INSERT INTO sms_user_coupon
                    (id, user_id, coupon_id, status, get_time, use_time)
                VALUES (?, ?, 5, 0, NOW(), NULL)
                """, userCouponId, USER_ID);
    }

    private int stockOf(long skuId) {
        return jdbcTemplate.queryForObject(
                "SELECT stock FROM pms_sku WHERE id = ?", Integer.class, skuId);
    }

    private String redisKey(String idempotencyKey) {
        return "order:idempotency:" + USER_ID + ":" + idempotencyKey;
    }

    private static final class DurationSeconds {
        private static final long ONE_DAY = TimeUnit.DAYS.toSeconds(1);

        private DurationSeconds() {
        }
    }
}
