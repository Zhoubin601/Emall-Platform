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
import com.zhoubibi.ai.ragent.mcp.config.McpToolAnnotations;
import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallCouponDO;
import com.zhoubibi.ai.ragent.mcp.dao.emall.mapper.EmallCouponMapper;
import com.zhoubibi.ai.ragent.mcp.executor.McpToolException;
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

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.OptionalLong;
import java.util.stream.Collectors;

import static com.zhoubibi.ai.ragent.mcp.executor.McpToolSchema.integer;
import static com.zhoubibi.ai.ragent.mcp.executor.McpToolSchema.number;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "ragent.emall", name = "enabled", havingValue = "true")
public class EmallMyCouponsMcpExecutor {

    private static final String TOOL_ID = "emall_query_my_coupons";
    private static final int DEFAULT_LIMIT = 10;
    private static final int MAX_LIMIT = 20;

    private final EmallCouponMapper couponMapper;
    private final EmallMcpIdentity identity;

    @Bean
    public McpServerFeatures.SyncToolSpecification emallQueryMyCouponsToolSpecification() {
        return McpServerFeatures.SyncToolSpecification.builder()
                .tool(Tool.builder()
                        .name(TOOL_ID)
                        .description("查询当前登录用户已领取、未使用且未过期的 E-MALL 优惠券，先显示即将到期的券。"
                                + "传小计时按应付金额最低、最早到期排序，最终以订单试算为准。")
                        .inputSchema(McpToolSchema.object()
                                .optional(number("subtotal", "用券前的商品小计（元），不含运费"))
                                .optional(integer("limit", "返回优惠券条数，默认 %d，最多 %d"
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
        Map<String, Object> args = McpToolResults.args(request);
        try {
            BigDecimal subtotal = EmallToolSupport.amount(args.get("subtotal"), "商品小计");
            int requested = MapUtil.getInt(args, "limit", DEFAULT_LIMIT);
            int limit = Math.max(1, Math.min(MAX_LIMIT, requested));
            List<EmallCouponDO> coupons =
                    couponMapper.selectUsable(userId.getAsLong(), subtotal, LocalDateTime.now().withNano(0), limit);
            if (coupons.isEmpty()) {
                return McpToolResults.success(subtotal == null
                        ? "当前商城账号没有未使用且未过期的优惠券。"
                        : "当前商城账号没有满足该商品小计使用门槛的有效优惠券。");
            }
            String heading = EmallToolSupport.listHeading("张券", coupons.get(0).matchCount(), coupons.size());
            return McpToolResults.success(heading + (subtotal == null ? "" : "按预计应付金额从低到高排列，首张优先推荐。\n") + coupons.stream().map(this::describe).collect(Collectors.joining("\n")));
        } catch (McpToolException e) {
            return McpToolResults.error(e.getMessage());
        } catch (DataAccessException e) {
            log.error("商城优惠券 MCP 查询失败", e);
            return McpToolResults.failure("商城优惠券查询", e);
        }
    }

    private String describe(EmallCouponDO coupon) {
        return "- %s | 领券记录 ID %d | 满 ¥%s 减 ¥%s | 到期 %s".formatted(
                coupon.name(), coupon.userCouponId(), coupon.minAmount().toPlainString(), coupon.discountAmount().toPlainString(),
                coupon.endTime().format(EmallToolSupport.MALL_TIME));
    }
}
