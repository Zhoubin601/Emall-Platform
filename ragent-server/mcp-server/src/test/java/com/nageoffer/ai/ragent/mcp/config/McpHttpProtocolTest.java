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

package com.nageoffer.ai.ragent.mcp.config;

import cn.hutool.jwt.JWT;
import cn.hutool.jwt.signers.JWTSignerUtil;
import com.nageoffer.ai.ragent.mcp.dao.emall.entity.EmallOrderDO;
import com.nageoffer.ai.ragent.mcp.dao.emall.entity.EmallOrderItemDO;
import com.nageoffer.ai.ragent.mcp.dao.emall.mapper.EmallOrderItemMapper;
import com.nageoffer.ai.ragent.mcp.dao.emall.mapper.EmallOrderMapper;
import com.nageoffer.ai.ragent.mcp.executor.McpToolResults;
import com.nageoffer.ai.ragent.mcp.executor.common.CurrentDateMcpExecutor;
import com.nageoffer.ai.ragent.mcp.executor.emall.EmallLogisticsQueryMcpExecutor;
import com.nageoffer.ai.ragent.mcp.executor.emall.EmallMcpIdentity;
import com.nageoffer.ai.ragent.mcp.executor.emall.EmallOrderQueryMcpExecutor;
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
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@SpringBootTest(classes = McpHttpProtocolTest.Application.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"server.address=127.0.0.1", "ragent.emall.enabled=true"})
class McpHttpProtocolTest {

    private static final String EMALL_SECRET = "test-key-for-emall-mcp-signatures-only";
    private static final String EMALL_ASSERTION = "com.nageoffer.ragent/emallAssertion";

    @LocalServerPort
    private int port;

    @Autowired
    private EmallOrderMapper emallOrders;

    @Autowired
    private EmallOrderItemMapper emallItems;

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
            when(emallOrders.selectRecent(42, 20)).thenReturn(List.of(ownedOrder));
            when(emallItems.selectByOrderIds(42, List.of(100L)))
                    .thenReturn(List.of(new EmallOrderItemDO(100, "水杯", new BigDecimal("20.00"), 2)));

            assertThat(text(client.callTool(orderTool, Map.of("limit", 500), assertion(orderTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)))).contains("EMALL-1", "水杯 ×2");
            assertThat(text(client.callTool(logisticsTool, query, assertion(logisticsTool, 42, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)))).contains("已发货", "实时物流轨迹");
            assertThat(text(client.callTool(orderTool, query, assertion(orderTool, 99, future, EMALL_SECRET))
                    .block(Duration.ofSeconds(5)))).contains("未找到").doesNotContain("水杯");
            verify(emallOrders).selectRecent(42, 20);
            verify(emallOrders).selectByOrderSn(99, "EMALL-1");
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
    @Import({McpServerConfig.class, EmallOrderQueryMcpExecutor.class, EmallLogisticsQueryMcpExecutor.class})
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
        EmallMcpIdentity emallIdentity() {
            return new EmallMcpIdentity(EMALL_SECRET);
        }

        @Bean
        McpServerFeatures.SyncToolSpecification currentDateToolSpecification() {
            return new CurrentDateMcpExecutor().currentDateToolSpecification();
        }
    }
}
