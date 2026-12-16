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
import com.nageoffer.ai.ragent.mcp.dao.emall.entity.EmallSkuDO;
import com.nageoffer.ai.ragent.mcp.dao.emall.mapper.EmallCatalogMapper;
import com.nageoffer.ai.ragent.mcp.executor.McpToolException;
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

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.integer;
import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.string;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "ragent.emall", name = "enabled", havingValue = "true")
public class EmallSkuQueryMcpExecutor {

    private static final String TOOL_ID = "emall_query_sku";
    private static final int MAX_SKUS = 20;
    private static final int MAX_SPEC_LENGTH = 100;

    private final EmallCatalogMapper catalogMapper;
    private final EmallMcpIdentity identity;

    @Bean
    public McpServerFeatures.SyncToolSpecification emallQuerySkuToolSpecification() {
        return McpServerFeatures.SyncToolSpecification.builder()
                .tool(Tool.builder()
                        .name(TOOL_ID)
                        .description("查询 E-MALL 在售商品的规格、当前单价、活动价和可售库存，最多返回 20 项。"
                                + "不知道商品 ID 时，先调用 emall_search_products。")
                        .inputSchema(McpToolSchema.object()
                                .required(integer("productId", "商城商品 ID，可从商品搜索结果取得"))
                                .optional(integer("skuId", "商城规格 ID，已知时用于精确查询"))
                                .optional(string("specName", "规格名称中的关键词，例如黑色，最多 100 个字符"))
                                .build())
                        .annotations(McpToolAnnotations.READ_ONLY)
                        .build())
                .callHandler((exchange, request) -> handleCall(request))
                .build();
    }

    private CallToolResult handleCall(CallToolRequest request) {
        if (identity.userId(request, TOOL_ID).isEmpty()) {
            return EmallToolSupport.loginRequired();
        }
        Map<String, Object> args = McpToolResults.args(request);
        String specName = StrUtil.trimToNull(MapUtil.getStr(args, "specName"));
        if (specName != null && specName.length() > MAX_SPEC_LENGTH) {
            return McpToolResults.error("规格关键词不能超过 100 个字符。");
        }
        try {
            Long productId = EmallToolSupport.positiveId(args.get("productId"), "商品 ID");
            if (productId == null) {
                return McpToolResults.error("请提供商城商品 ID，可以先搜索商品。");
            }
            Long skuId = EmallToolSupport.positiveId(args.get("skuId"), "规格 ID");
            List<EmallSkuDO> skus = catalogMapper.selectSkus(productId, skuId, specName, LocalDateTime.now().withNano(0), MAX_SKUS);
            if (skus.isEmpty()) {
                return McpToolResults.success("未找到该在售商品的匹配规格。");
            }
            String summary = skus.stream().map(this::describe).collect(Collectors.joining("\n"));
            return McpToolResults.success(skus.get(0).productName() + "\n"
                    + EmallToolSupport.listHeading("项规格", skus.get(0).matchCount(), skus.size()) + summary);
        } catch (McpToolException e) {
            return McpToolResults.error(e.getMessage());
        } catch (DataAccessException e) {
            log.error("商城规格 MCP 查询失败", e);
            return McpToolResults.failure("商城规格查询", e);
        }
    }

    private String describe(EmallSkuDO sku) {
        String price = sku.promoPrice() == null
                ? "当前单价 ¥" + sku.price().toPlainString()
                : "活动价 ¥%s（常规价 ¥%s）".formatted(sku.promoPrice().toPlainString(), sku.price().toPlainString());
        String stock = sku.availableStock() > 0 ? "可售 %d 件".formatted(sku.availableStock()) : "缺货";
        return "- %s | 规格 ID %d | %s | %s".formatted(sku.specName(), sku.skuId(), price, stock);
    }
}
