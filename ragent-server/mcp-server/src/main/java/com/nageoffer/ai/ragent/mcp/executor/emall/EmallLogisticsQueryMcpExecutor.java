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

package com.nageoffer.ai.ragent.mcp.executor.emall;

import com.nageoffer.ai.ragent.mcp.config.McpToolAnnotations;
import com.nageoffer.ai.ragent.mcp.dao.emall.mapper.EmallOrderMapper;
import com.nageoffer.ai.ragent.mcp.executor.McpToolResults;
import com.nageoffer.ai.ragent.mcp.executor.McpToolSchema;
import io.modelcontextprotocol.server.McpServerFeatures;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import io.modelcontextprotocol.spec.McpSchema.Tool;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

import java.util.OptionalLong;

import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.string;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "ragent.emall", name = "enabled", havingValue = "true")
public class EmallLogisticsQueryMcpExecutor {

    private static final String TOOL_ID = "emall_query_logistics";

    private final EmallOrderMapper orderMapper;
    private final EmallMcpIdentity identity;

    @Bean
    public McpServerFeatures.SyncToolSpecification emallQueryLogisticsToolSpecification() {
        return McpServerFeatures.SyncToolSpecification.builder()
                .tool(Tool.builder()
                        .name(TOOL_ID)
                        .description("按订单编号查询当前用户在 E-MALL 商城订单的发货状态。"
                                + "用户没有订单编号时，先调用 emall_query_order 查询并确定订单。"
                                + "商城目前仅提供订单状态，运单号、承运商和实时轨迹暂无数据。")
                        .inputSchema(McpToolSchema.object()
                                .required(string("orderSn", "E-MALL 订单编号"))
                                .build())
                        .annotations(McpToolAnnotations.READ_ONLY)
                        .build())
                .callHandler((exchange, request) -> handleCall(request))
                .build();
    }

    private CallToolResult handleCall(CallToolRequest request) {
        OptionalLong userId = identity.userId(request, TOOL_ID);
        if (userId.isEmpty()) {
            return EmallOrderSupport.loginRequired();
        }
        String orderSn = EmallOrderSupport.orderSn(request);
        if (orderSn == null || orderSn.length() > EmallOrderSupport.MAX_ORDER_SN_LENGTH) {
            return McpToolResults.error("请提供有效的商城订单编号，可以先查询最近订单。");
        }
        try {
            return orderMapper.selectByOrderSn(userId.getAsLong(), orderSn)
                    .map(order -> McpToolResults.success("订单 " + order.orderSn() + " 当前状态："
                            + EmallOrderSupport.orderStatus(order.status())
                            + "。商城目前未提供运单号、承运商或实时物流轨迹。"))
                    .orElseGet(EmallOrderSupport::orderNotFound);
        } catch (DataAccessException e) {
            log.error("商城发货状态 MCP 查询失败", e);
            return McpToolResults.failure("商城发货状态查询", e);
        }
    }
}
