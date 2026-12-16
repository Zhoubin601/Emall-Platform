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
import com.nageoffer.ai.ragent.mcp.dao.emall.entity.EmallProductMatchDO;
import com.nageoffer.ai.ragent.mcp.dao.emall.mapper.EmallCatalogMapper;
import com.nageoffer.ai.ragent.mcp.executor.McpToolException;
import com.nageoffer.ai.ragent.mcp.executor.McpToolResults;
import com.nageoffer.ai.ragent.mcp.executor.McpToolSchema;
import io.modelcontextprotocol.server.McpServerFeatures;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import io.modelcontextprotocol.spec.McpSchema.Tool;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.net.URI;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.integer;
import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.number;
import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.string;

@Slf4j
@Component
@ConditionalOnProperty(prefix = "ragent.emall", name = "enabled", havingValue = "true")
public class EmallProductSearchMcpExecutor {

    private static final String TOOL_ID = "emall_search_products";
    private static final int DEFAULT_LIMIT = 5;
    private static final int MAX_LIMIT = 20;
    private static final int MAX_KEYWORD_LENGTH = 100;

    private final EmallCatalogMapper catalogMapper;
    private final EmallMcpIdentity identity;
    private final URI storeOrigin;

    public EmallProductSearchMcpExecutor(EmallCatalogMapper catalogMapper, EmallMcpIdentity identity,
                                        @Value("${ragent.emall.store-origin}") URI storeOrigin) {
        this.catalogMapper = catalogMapper;
        this.identity = identity;
        this.storeOrigin = storeOrigin;
    }

    @Bean
    public McpServerFeatures.SyncToolSpecification emallSearchProductsToolSpecification() {
        return McpServerFeatures.SyncToolSpecification.builder()
                .tool(Tool.builder()
                        .name(TOOL_ID)
                        .description("根据商品关键词、分类或预算搜索 E-MALL 在售商品，有货的结果优先。"
                                + "返回商品 ID、匹配的规格起价和商品页链接；查询具体规格时使用 emall_query_sku。")
                        .inputSchema(McpToolSchema.object()
                                .optional(string("keyword", "商品名称或描述中的关键词，最多 100 个字符"))
                                .optional(integer("categoryId", "商城商品分类 ID，已知时填写"))
                                .optional(number("maxPrice", "用户预算上限（元），按当前规格价格筛选"))
                                .optional(integer("limit", "返回商品条数，默认 %d，最多 %d"
                                        .formatted(DEFAULT_LIMIT, MAX_LIMIT)).defaultTo(DEFAULT_LIMIT))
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
        String keyword = StrUtil.trimToNull(MapUtil.getStr(args, "keyword"));
        if (keyword != null && keyword.length() > MAX_KEYWORD_LENGTH) {
            return McpToolResults.error("商品关键词不能超过 100 个字符。");
        }
        try {
            Long categoryId = EmallToolSupport.positiveId(args.get("categoryId"), "商品分类 ID");
            BigDecimal maxPrice = EmallToolSupport.amount(args.get("maxPrice"), "预算上限");
            int requested = MapUtil.getInt(args, "limit", DEFAULT_LIMIT);
            int limit = Math.max(1, Math.min(MAX_LIMIT, requested));
            List<EmallProductMatchDO> matches =
                    catalogMapper.searchProducts(keyword, categoryId, maxPrice, LocalDateTime.now().withNano(0), limit);
            if (matches.isEmpty()) {
                return McpToolResults.success("未找到符合条件的在售商品。");
            }
            String heading = EmallToolSupport.listHeading("款商品", matches.get(0).matchCount(), matches.size());
            return McpToolResults.success(heading + matches.stream().map(this::describe).collect(Collectors.joining("\n")));
        } catch (McpToolException e) {
            return McpToolResults.error(e.getMessage());
        } catch (DataAccessException e) {
            log.error("商城商品搜索 MCP 查询失败", e);
            return McpToolResults.failure("商城商品搜索", e);
        }
    }

    private String describe(EmallProductMatchDO match) {
        String stock = match.inStock() ? "匹配规格有货" : "匹配规格缺货";
        return "- %s | 商品 ID %d | ¥%s 起 | %s | 商品详情 %s".formatted(
                match.productName(), match.productId(), match.price().toPlainString(), stock,
                storeOrigin.resolve("/product/" + match.productId()));
    }
}
