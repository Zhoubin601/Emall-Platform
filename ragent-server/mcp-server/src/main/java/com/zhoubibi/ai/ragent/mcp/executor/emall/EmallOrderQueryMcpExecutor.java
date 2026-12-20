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

package com.zhoubibi.ai.ragent.mcp.executor.emall;

import cn.hutool.core.map.MapUtil;
import cn.hutool.core.util.StrUtil;
import com.zhoubibi.ai.ragent.mcp.config.McpToolAnnotations;
import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallOrderDO;
import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallOrderItemDO;
import com.zhoubibi.ai.ragent.mcp.dao.emall.mapper.EmallOrderItemMapper;
import com.zhoubibi.ai.ragent.mcp.dao.emall.mapper.EmallOrderMapper;
import com.zhoubibi.ai.ragent.mcp.executor.McpToolResults;
import com.zhoubibi.ai.ragent.mcp.executor.McpToolSchema;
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

import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.OptionalLong;
import java.util.stream.Collectors;

import static com.zhoubibi.ai.ragent.mcp.executor.McpToolSchema.integer;
import static com.zhoubibi.ai.ragent.mcp.executor.McpToolSchema.string;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "ragent.emall", name = "enabled", havingValue = "true")
public class EmallOrderQueryMcpExecutor {

    private static final String TOOL_ID = "emall_query_order";
    private static final int DEFAULT_LIMIT = 5;
    private static final int MAX_LIMIT = 20;

    private final EmallOrderMapper orderMapper;
    private final EmallOrderItemMapper orderItemMapper;
    private final EmallMcpIdentity identity;

    @Bean
    public McpServerFeatures.SyncToolSpecification emallQueryOrderToolSpecification() {
        return McpServerFeatures.SyncToolSpecification.builder()
                .tool(Tool.builder()
                        .name(TOOL_ID)
                        .description("查询当前登录用户在 E-MALL 商城的订单、商品明细、金额和状态。"
                                + "提供商城订单编号时查单笔详情；列表可按下单月份、退款或待付款状态筛选。取消前查 pending_payment，有多个候选时请用户选择。"
                                + "用户想看发货状态但没有订单编号时，先用本工具查找对应订单。")
                        .inputSchema(McpToolSchema.object()
                                .optional(string("orderSn", "E-MALL 订单编号，省略时查询最近订单"))
                                .optional(string("month", "筛选下单月份，格式 YYYY-MM，只用于订单列表"))
                                .optional(string("scope", "退款相关订单用 refund，待付款订单用 pending_payment，只用于列表").options(List.of("refund", "pending_payment")))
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
            return EmallToolSupport.loginRequired();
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
            Map<String, Object> arguments = McpToolResults.args(request);
            String rawMonth = StrUtil.trimToNull(MapUtil.getStr(arguments, "month"));
            if (rawMonth != null && !rawMonth.matches("[0-9]{4}-[0-9]{2}")) {
                return McpToolResults.error("下单月份请使用 YYYY-MM 格式。");
            }
            YearMonth month = rawMonth == null ? null : YearMonth.parse(rawMonth);
            String scope = MapUtil.getStr(arguments, "scope");
            if (scope != null && !List.of("refund", "pending_payment").contains(scope)) return McpToolResults.error("订单筛选条件无效");
            int requested = MapUtil.getInt(arguments, "limit", DEFAULT_LIMIT);
            int limit = Math.max(1, Math.min(MAX_LIMIT, requested));
            return describe(mallUserId, orderMapper.selectRecent(mallUserId,
                    month == null ? null : month.atDay(1).atStartOfDay(),
                    month == null ? null : month.plusMonths(1).atDay(1).atStartOfDay(), scope, limit));
        } catch (DateTimeParseException e) {
            return McpToolResults.error("下单月份请使用有效的 YYYY-MM。");
        } catch (DataAccessException e) {
            log.error("商城订单 MCP 查询失败", e);
            return McpToolResults.failure("商城订单查询", e);
        }
    }

    private CallToolResult describe(long mallUserId, List<EmallOrderDO> matches) {
        if (matches.isEmpty()) {
            return McpToolResults.success("当前商城账号下未查到符合条件的订单。");
        }
        List<Long> orderIds = matches.stream().map(EmallOrderDO::id).toList();
        Map<Long, List<EmallOrderItemDO>> itemsByOrder = orderItemMapper.selectByOrderIds(mallUserId, orderIds)
                .stream().collect(Collectors.groupingBy(EmallOrderItemDO::orderId));
        StringBuilder result = new StringBuilder();
        for (EmallOrderDO order : matches) {
            result.append("订单 ").append(order.orderSn()).append(" | ")
                    .append(EmallOrderSupport.orderStatus(order.status())).append(" | 金额 ¥")
                    .append(order.totalAmount() == null ? "未记录" : order.totalAmount().toPlainString()).append(" | 下单 ")
                    .append(order.createTime() == null ? "时间未记录" : order.createTime().format(EmallToolSupport.MALL_TIME))
                    .append('\n');
            for (EmallOrderItemDO item : itemsByOrder.getOrDefault(order.id(), List.of())) {
                result.append("- ").append(StrUtil.blankToDefault(item.productName(), "未记录商品名称"));
                if (item.productCount() != null) {
                    result.append(" ×").append(item.productCount()).append(" 件");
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
