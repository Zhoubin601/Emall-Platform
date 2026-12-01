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

import cn.hutool.core.map.MapUtil;
import cn.hutool.core.util.StrUtil;
import com.nageoffer.ai.ragent.mcp.config.McpToolAnnotations;
import com.nageoffer.ai.ragent.mcp.dao.emall.entity.EmallOrderDO;
import com.nageoffer.ai.ragent.mcp.dao.emall.entity.EmallOrderItemDO;
import com.nageoffer.ai.ragent.mcp.dao.emall.mapper.EmallOrderItemMapper;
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

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.OptionalLong;
import java.util.stream.Collectors;

import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.integer;
import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.string;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "ragent.emall", name = "enabled", havingValue = "true")
public class EmallOrderQueryMcpExecutor {

    private static final String TOOL_ID = "emall_query_order";
    private static final int DEFAULT_LIMIT = 5;
    private static final int MAX_LIMIT = 20;
    private static final DateTimeFormatter ORDER_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final EmallOrderMapper orderMapper;
    private final EmallOrderItemMapper orderItemMapper;
    private final EmallMcpIdentity identity;

    @Bean
    public McpServerFeatures.SyncToolSpecification emallQueryOrderToolSpecification() {
        return McpServerFeatures.SyncToolSpecification.builder()
                .tool(Tool.builder()
                        .name(TOOL_ID)
                        .description("查询当前登录用户在 E-MALL 商城的订单、商品明细、金额和状态。"
                                + "提供商城订单编号时查单笔详情，未提供时查最近几笔。"
                                + "用户想看发货状态但没有订单编号时，先用本工具查找对应订单。")
                        .inputSchema(McpToolSchema.object()
                                .optional(string("orderSn", "E-MALL 订单编号，省略时查询最近订单"))
                                .optional(integer("limit", "查询最近订单的条数，默认 %d，最多 %d"
                                        .formatted(DEFAULT_LIMIT, MAX_LIMIT)).defaultTo(DEFAULT_LIMIT))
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
        if (orderSn != null && orderSn.length() > EmallOrderSupport.MAX_ORDER_SN_LENGTH) {
            return McpToolResults.error("商城订单编号不能超过 64 个字符。");
        }
        long mallUserId = userId.getAsLong();
        try {
            if (orderSn != null) {
                return orderMapper.selectByOrderSn(mallUserId, orderSn)
                        .map(order -> describe(mallUserId, List.of(order)))
                        .orElseGet(EmallOrderSupport::orderNotFound);
            }
            int requested = MapUtil.getInt(McpToolResults.args(request), "limit", DEFAULT_LIMIT);
            int limit = Math.max(1, Math.min(MAX_LIMIT, requested));
            return describe(mallUserId, orderMapper.selectRecent(mallUserId, limit));
        } catch (DataAccessException e) {
            log.error("商城订单 MCP 查询失败", e);
            return McpToolResults.failure("商城订单查询", e);
        }
    }

    private CallToolResult describe(long mallUserId, List<EmallOrderDO> matches) {
        if (matches.isEmpty()) {
            return McpToolResults.success("当前商城账号下还没有订单。");
        }
        List<Long> orderIds = matches.stream().map(EmallOrderDO::id).toList();
        Map<Long, List<EmallOrderItemDO>> itemsByOrder = orderItemMapper.selectByOrderIds(mallUserId, orderIds)
                .stream().collect(Collectors.groupingBy(EmallOrderItemDO::orderId));
        StringBuilder result = new StringBuilder();
        for (EmallOrderDO order : matches) {
            result.append("订单 ").append(order.orderSn()).append(" | ")
                    .append(EmallOrderSupport.orderStatus(order.status())).append(" | 金额 ¥")
                    .append(order.totalAmount().toPlainString()).append(" | 下单 ")
                    .append(order.createTime().format(ORDER_TIME)).append('\n');
            for (EmallOrderItemDO item : itemsByOrder.getOrDefault(order.id(), List.of())) {
                result.append("- ").append(StrUtil.blankToDefault(item.productName(), "未记录商品名称"));
                if (item.productCount() != null) {
                    result.append(" ×").append(item.productCount());
                }
                if (item.productPrice() != null) {
                    result.append(" | 单价 ¥").append(item.productPrice().toPlainString());
                }
                result.append('\n');
            }
        }
        return McpToolResults.success(result.toString().stripTrailing());
    }
}
