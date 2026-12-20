/*
 * Licensed to the Apache Software Foundation (ASF) under one or more
 * contributor license agreements.  See the NOTICE file distributed with
 * this work for additional information regarding copyright ownership.
 * The ASF licenses this file to You under the Apache License, Version 2.0
 * (the "License"); you may not use this file except in compliance with
 * the License.  You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

package com.zhoubibi.ai.ragent.mcp.config;

import cn.hutool.jwt.JWT;
import cn.hutool.jwt.signers.JWTSignerUtil;
import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallCouponDO;
import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallOrderDO;
import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallOrderItemDO;
import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallProductMatchDO;
import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallSkuDO;
import com.zhoubibi.ai.ragent.mcp.dao.emall.mapper.EmallCatalogMapper;
import com.zhoubibi.ai.ragent.mcp.dao.emall.mapper.EmallCouponMapper;
import com.zhoubibi.ai.ragent.mcp.dao.emall.mapper.EmallOrderItemMapper;
import com.zhoubibi.ai.ragent.mcp.dao.emall.mapper.EmallOrderMapper;
import com.zhoubibi.ai.ragent.mcp.executor.McpToolResults;
import com.zhoubibi.ai.ragent.mcp.executor.common.CurrentDateMcpExecutor;
import com.zhoubibi.ai.ragent.mcp.executor.emall.EmallLogisticsQueryMcpExecutor;
import com.zhoubibi.ai.ragent.mcp.executor.emall.EmallMcpIdentity;
import com.zhoubibi.ai.ragent.mcp.executor.emall.EmallActionMcpExecutor;
import com.zhoubibi.ai.ragent.mcp.executor.emall.EmallMyCouponsMcpExecutor;
import com.zhoubibi.ai.ragent.mcp.executor.emall.EmallOrderQueryMcpExecutor;
import com.zhoubibi.ai.ragent.mcp.executor.emall.EmallProductSearchMcpExecutor;
import com.zhoubibi.ai.ragent.mcp.executor.emall.EmallSkuQueryMcpExecutor;
import io.agentscope.core.tool.mcp.McpClientBuilder;
import io.modelcontextprotocol.server.McpServerFeatures;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import io.modelcontextprotocol.spec.McpSchema.TextContent;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@SpringBootTest(classes = McpHttpProtocolTest.Application.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"server.address=127.0.0.1", "ragent.emall.enabled=true"})
class McpHttpProtocolTest {

    private static final String EMALL_SECRET = "test-key-for-emall-mcp-signatures-only";
    private static final String EMALL_ASSERTION = "com.zhoubibi.ai.ragent/emallAssertion";

    @LocalServerPort
    private int port;

    @Autowired
    private EmallOrderMapper emallOrders;

    @Autowired
    private EmallOrderItemMapper emallItems;

    @Autowired
    private EmallCatalogMapper emallCatalog;

    @Autowired
    private EmallCouponMapper emallCoupons;

    @Test
    void shouldDiscoverAndCallCommonToolOverHttp() {
        try (var client = McpClientBuilder.create("ragent-test")
                .streamableHttpTransport("http://127.0.0.1:" + port + "/mcp")
                .buildSync()) {
            client.initialize().block(Duration.ofSeconds(5));
            assertThat(client.listTools().block(Duration.ofSeconds(5)))
                    .extracting(tool -> tool.name())
                    .contains("current_date");

            CallToolResult date = client.callTool("current_date", Map.of("timezone", "UTC"))
                    .block(Duration.ofSeconds(5));
            assertThat(date.isError()).isFalse();
            assertThat(((TextContent) date.content().get(0)).text()).contains("当前日期");
        }
    }

    @Test
    void shouldRequireSignedMallIdentityAndQueryOnlyItsOrdersOverHttp() {
        String orderTool = "emall_query_order";
        String logisticsTool = "emall_query_logistics";
        Map<String, Object> query = Map.of("orderSn", "EMALL-1");
        long future = Instant.now().plusSeconds(60).getEpochSecond();
        try (var client = McpClientBuilder.create("emall-test")
                .streamableHttpTransport("http://127.0.0.1:" + port + "/mcp")
                .buildSync()) {
            client.initialize().block(Duration.ofSeconds(5));
            assertThat(client.listTools().block(Duration.ofSeconds(5)))
                    .extracting(tool -> tool.name()).contains(orderTool, logisticsTool);

            assertThat(client.callTool(orderTool, query, Map.of(McpToolResults.META_USER_ID, "42"))
                    .block(Duration.ofSeconds(5)).isError()).isTrue();
            assertThat(client.callTool(orderTool, query, assertion(orderTool, 42, future, EMALL_SECRET + "wrong"))
                    .block(Duration.ofSeconds(5)).isError()).isTrue();
            assertThat(client.callTool(orderTool, query, assertion(orderTool, 42, future - 120, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)).isError()).isTrue();
            assertThat(client.callTool(logisticsTool, query, assertion(orderTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)).isError()).isTrue();
            verifyNoInteractions(emallOrders, emallItems);

            EmallOrderDO ownedOrder = new EmallOrderDO(
                    100, "EMALL-1", 2, new BigDecimal("40.00"), LocalDateTime.of(2026, 1, 1, 12, 0));
            when(emallOrders.selectByOrderSn(42, "EMALL-1")).thenReturn(Optional.of(ownedOrder));
            when(emallOrders.selectRecent(42, null, null, null, 20)).thenReturn(List.of(ownedOrder));
            when(emallItems.selectByOrderIds(42, List.of(100L)))
                    .thenReturn(List.of(new EmallOrderItemDO(100, "水杯", new BigDecimal("20.00"), 2)));

            assertThat(text(client.callTool(orderTool, Map.of("limit", 500), assertion(orderTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)))).contains("EMALL-1", "水杯 ×2");
            assertThat(text(client.callTool(logisticsTool, query, assertion(logisticsTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)))).contains("已发货", "实时物流轨迹");
            assertThat(text(client.callTool(orderTool, query, assertion(orderTool, 99, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)))).contains("未找到").doesNotContain("水杯");
            verify(emallOrders).selectRecent(42, null, null, null, 20);
            client.callTool(orderTool, Map.of("scope", "pending_payment"), assertion(orderTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5));
            verify(emallOrders).selectRecent(42, null, null, "pending_payment", 5);
            verify(emallOrders).selectByOrderSn(99, "EMALL-1");
        }
    }

    @Test
    void shouldSearchProductsAndReadSkuPricesOverHttp() {
        String searchTool = "emall_search_products";
        String skuTool = "emall_query_sku";
        long future = Instant.now().plusSeconds(60).getEpochSecond();
        BigDecimal budget = new BigDecimal("30.00");
        Map<String, Object> search = Map.of("keyword", "水杯", "categoryId", 3, "maxPrice", 30, "limit", 500);
        Map<String, Object> sku = Map.of("productId", 7, "specName", "蓝色");

        try (var client = McpClientBuilder.create("emall-catalog-test")
                .streamableHttpTransport("http://127.0.0.1:" + port + "/mcp")
                .buildSync()) {
            client.initialize().block(Duration.ofSeconds(5));
            assertThat(client.listTools().block(Duration.ofSeconds(5)).stream()
                    .filter(tool -> List.of(searchTool, skuTool).contains(tool.name())))
                    .hasSize(2)
                    .allSatisfy(tool -> {
                        assertThat(tool.annotations().readOnlyHint()).isTrue();
                        assertThat(tool.inputSchema().properties()).doesNotContainKey("userId");
                    });
            assertThat(client.callTool(searchTool, search).block(Duration.ofSeconds(5)).isError()).isTrue();
            assertThat(client.callTool(skuTool, sku, assertion(searchTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)).isError()).isTrue();
            assertThat(client.callTool(skuTool, Map.of("productId", 7.5), assertion(skuTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)).isError()).isTrue();
            verifyNoInteractions(emallCatalog);

            when(emallCatalog.searchProducts(eq("水杯"), eq(3L), eq(budget), any(LocalDateTime.class), eq(20)))
                    .thenReturn(List.of(new EmallProductMatchDO(7, "运动水杯", new BigDecimal("19.90"), true, 2L)));
            when(emallCatalog.selectSkus(eq(7L), isNull(), eq("蓝色"), any(LocalDateTime.class), eq(20)))
                    .thenReturn(List.of(new EmallSkuDO(11, "运动水杯", "蓝色", new BigDecimal("29.90"),
                            new BigDecimal("19.90"), 2, 1L)));

            CallToolResult products = client.callTool(searchTool, search, assertion(searchTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5));
            assertThat(products.isError()).isFalse();
            assertThat(text(products)).contains("共 2 款商品", "列出前 1 款商品", "商品 ID 7", "¥19.90", "匹配规格有货", "/product/7");

            CallToolResult specs = client.callTool(skuTool, sku, assertion(skuTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5));
            assertThat(specs.isError()).isFalse();
            assertThat(text(specs)).contains("蓝色", "规格 ID 11", "活动价 ¥19.90", "常规价 ¥29.90", "可售 2 件");
        }
    }

    @Test
    void shouldUseSignedAccountAndSubtotalToReadPrivateCouponsOverHttp() {
        String toolId = "emall_query_my_coupons";
        long future = Instant.now().plusSeconds(60).getEpochSecond();
        BigDecimal subtotal = new BigDecimal("30.00");
        try (var client = McpClientBuilder.create("emall-coupon-test")
                .streamableHttpTransport("http://127.0.0.1:" + port + "/mcp")
                .buildSync()) {
            client.initialize().block(Duration.ofSeconds(5));
            var coupon = client.listTools().block(Duration.ofSeconds(5)).stream()
                    .filter(tool -> tool.name().equals(toolId)).findFirst().orElseThrow();
            assertThat(coupon.annotations().readOnlyHint()).isTrue();
            assertThat(coupon.inputSchema().properties()).containsOnlyKeys("subtotal", "limit");

            Map<String, Object> query = Map.of("subtotal", 30, "userId", 42);
            assertThat(client.callTool(toolId, query, Map.of(McpToolResults.META_USER_ID, "42"))
                    .block(Duration.ofSeconds(5)).isError()).isTrue();
            assertThat(client.callTool(toolId, Map.of("subtotal", -1), assertion(toolId, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)).isError()).isTrue();
            verifyNoInteractions(emallCoupons);

            when(emallCoupons.selectUsable(eq(42L), eq(subtotal), any(LocalDateTime.class), eq(10)))
                    .thenReturn(List.of(new EmallCouponDO("买家专享券", new BigDecimal("30.00"),
                            new BigDecimal("5.00"), LocalDateTime.of(2026, 12, 31, 10, 0), 11L, 1L)));

            CallToolResult owned = client.callTool(toolId, query, assertion(toolId, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5));
            assertThat(owned.isError()).isFalse();
            assertThat(text(owned)).contains("买家专享券", "满 ¥30.00 减 ¥5.00", "2026-12-31 10:00:00");

            CallToolResult other = client.callTool(toolId, query, assertion(toolId, 99, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5));
            assertThat(other.isError()).isFalse();
            assertThat(text(other)).contains("没有满足").doesNotContain("买家专享券");
            verify(emallCoupons).selectUsable(eq(99L), eq(subtotal), any(LocalDateTime.class), eq(10));
        }
    }

    @Test
    void discoversCheckoutSchemasAndRejectsUnsignedCalls() {
        try (var client = McpClientBuilder.create("checkout-test")
                .streamableHttpTransport("http://127.0.0.1:" + port + "/mcp").buildSync()) {
            client.initialize().block(Duration.ofSeconds(5));
            var tools = client.listTools().block(Duration.ofSeconds(5)).stream()
                    .filter(t -> t.name().startsWith("emall_")).toList();
            assertThat(tools).hasSize(11);
            assertThat(tools.stream().filter(t -> !t.annotations().readOnlyHint()).map(t -> t.name()))
                    .containsExactlyInAnyOrder("emall_create_order", "emall_cancel_order", "emall_request_refund", "emall_submit_feedback");
            assertThat(tools.stream().filter(t -> t.name().equals("emall_create_order")).findFirst().orElseThrow()
                    .inputSchema().properties()).containsOnlyKeys("previewId");
            for (String name : List.of("emall_query_addresses", "emall_preview_order", "emall_create_order", "emall_cancel_order")) {
                assertThat(client.callTool(name, Map.of()).block(Duration.ofSeconds(5)).isError()).isTrue();
            }
        }
    }

    private static Map<String, Object> assertion(String tool, long subject, long expires, String secret) {
        return Map.of(EMALL_ASSERTION, JWT.create()
                .setPayload("aud", "emall-mcp")
                .setPayload("sub", Long.toString(subject))
                .setPayload("tool", tool)
                .setPayload("exp", expires)
                .sign(JWTSignerUtil.hs256(secret.getBytes(StandardCharsets.UTF_8))));
    }

    private static String text(CallToolResult result) {
        return ((TextContent) result.content().get(0)).text();
    }

    @SpringBootConfiguration
    @EnableAutoConfiguration(exclude = DataSourceAutoConfiguration.class)
    @Import({McpServerConfig.class, EmallActionMcpExecutor.class, EmallOrderQueryMcpExecutor.class, EmallLogisticsQueryMcpExecutor.class,
            EmallProductSearchMcpExecutor.class, EmallSkuQueryMcpExecutor.class, EmallMyCouponsMcpExecutor.class})
    static class Application {

        @Bean
        EmallOrderMapper emallOrders() {
            return mock(EmallOrderMapper.class);
        }

        @Bean
        EmallOrderItemMapper emallItems() {
            return mock(EmallOrderItemMapper.class);
        }

        @Bean
        EmallCatalogMapper emallCatalog() {
            return mock(EmallCatalogMapper.class);
        }

        @Bean
        EmallCouponMapper emallCoupons() {
            return mock(EmallCouponMapper.class);
        }

        @Bean
        EmallMcpIdentity emallIdentity() {
            return new EmallMcpIdentity(EMALL_SECRET);
        }

        @Bean
        McpServerFeatures.SyncToolSpecification currentDateToolSpecification() {
            return new CurrentDateMcpExecutor().currentDateToolSpecification();
        }
    }
}
