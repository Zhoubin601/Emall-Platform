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

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nageoffer.ai.ragent.mcp.config.McpToolAnnotations;
import com.nageoffer.ai.ragent.mcp.executor.McpToolResults;
import com.nageoffer.ai.ragent.mcp.executor.McpToolSchema;
import io.modelcontextprotocol.server.McpServerFeatures.SyncToolSpecification;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import io.modelcontextprotocol.spec.McpSchema.Tool;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;

import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.array;
import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.integer;
import static com.nageoffer.ai.ragent.mcp.executor.McpToolSchema.string;

@Slf4j
@Component
@ConditionalOnProperty(prefix = "ragent.emall", name = "enabled", havingValue = "true")
public class EmallActionMcpExecutor {
    private final EmallMcpIdentity identity;
    private final URI apiBase;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

    public EmallActionMcpExecutor(EmallMcpIdentity identity, @Value("${ragent.emall.api-base-url}") URI apiBase) {
        this.identity = identity;
        this.apiBase = apiBase;
    }

    @Bean
    public SyncToolSpecification emallCancelOrderToolSpecification() {
        return specification("emall_cancel_order", "cancel-order",
                "取消当前用户的待付款订单。先查订单并核对编号，只有用户明确要取消时才提出此操作。取消后由商城回补库存并释放用券。",
                orderInput());
    }

    @Bean
    public SyncToolSpecification emallRequestRefundToolSpecification() {
        return specification("emall_request_refund", "request-refund",
                "为当前用户已付款或已发货的订单提交退款审核。先查订单并核对编号。提交后状态为退款审核中，不代表已退款。",
                orderInput());
    }

    @Bean
    public SyncToolSpecification emallCreateOrderToolSpecification() {
        return specification("emall_create_order", "create-order",
                "为当前用户创建待付款订单，按商城规则重新校验价格、库存与用券。先查询 SKU 并向用户核对商品、规格、数量和价格，然后请求确认。"
                        + "不要把商品 ID 当规格 ID；只有用户选定个人优惠券时才填写领券记录 ID。此工具不会付款或设置订单地址。",
                McpToolSchema.object()
                        .required(array("items", "本订单商品与规格各自的购买件数",
                                McpToolSchema.object()
                                        .required(integer("skuId", "已核对的 SKU 规格 ID").title("规格 ID"))
                                        .required(integer("productCount", "该规格购买件数，1 至 100").title("购买件数")))
                                .title("订单商品"))
                        .optional(integer("userCouponId", "已选定的领券记录 ID").title("个人优惠券 ID")));
    }

    @Bean
    public SyncToolSpecification emallSubmitFeedbackToolSpecification() {
        return specification("emall_submit_feedback", "submit-feedback",
                "使用当前商城账号提交客服反馈。只写用户提供的内容，不补用户未描述的故障、尝试过的排查步骤或诉求。",
                McpToolSchema.object()
                        .required(string("type", "反馈类型").title("反馈类型").options(List.of("咨询", "投诉", "建议")))
                        .required(string("content", "用户提供并确认的反馈内容，最多 1000 字符").title("反馈内容")));
    }

    private McpToolSchema orderInput() {
        return McpToolSchema.object().required(string("orderSn", "已核对的 E-MALL 订单编号").title("商城订单编号"));
    }

    private SyncToolSpecification specification(String tool, String endpoint, String description, McpToolSchema input) {
        return SyncToolSpecification.builder()
                .tool(Tool.builder().name(tool).description(description).inputSchema(input.build())
                        .annotations(McpToolAnnotations.WRITE).build())
                .callHandler((exchange, request) -> handleCall(tool, endpoint, request))
                .build();
    }

    private CallToolResult handleCall(String tool, String endpoint, CallToolRequest request) {
        if (identity.userId(request, tool).isEmpty()) {
            return EmallToolSupport.loginRequired();
        }
        try {
            HttpRequest httpRequest = HttpRequest.newBuilder(apiBase.resolve("/api/internal/ragent-mcp/" + endpoint))
                    .timeout(Duration.ofSeconds(15))
                    .header("X-Emall-Mcp-Assertion", identity.assertion(request))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(McpToolResults.args(request))))
                    .build();
            HttpResponse<String> response = client.send(httpRequest, HttpResponse.BodyHandlers.ofString());
            int status = response.statusCode();
            if (status == 401 || status == 403) {
                return EmallToolSupport.loginRequired();
            }
            if (status >= 400 && status < 500) {
                JsonNode result = json.readTree(response.body());
                return McpToolResults.error(result.path("message").asText("商城拒绝了本次操作，请检查订单状态和参数。"));
            }
            if (status == 200) {
                String message = json.readTree(response.body()).path("message").asText();
                if (!message.isBlank()) {
                    return McpToolResults.success(message);
                }
            }
            log.warn("商城业务操作回执异常, tool={}, status={}", tool, status);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (IOException e) {
            log.warn("商城业务操作回执不可读, tool={}, error={}", tool, e.getClass().getSimpleName());
        }
        return McpToolResults.error("暂未收到商城操作结果，请先到商城查看处理状态，再决定是否重试。");
    }
}
