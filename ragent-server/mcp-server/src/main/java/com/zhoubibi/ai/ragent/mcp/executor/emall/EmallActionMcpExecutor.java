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

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zhoubibi.ai.ragent.mcp.config.McpToolAnnotations;
import com.zhoubibi.ai.ragent.mcp.dao.emall.mapper.EmallOrderMapper;
import com.zhoubibi.ai.ragent.mcp.executor.McpToolResults;
import com.zhoubibi.ai.ragent.mcp.executor.McpToolSchema;
import io.modelcontextprotocol.server.McpServerFeatures.SyncToolSpecification;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import io.modelcontextprotocol.spec.McpSchema.Tool;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;

import static com.zhoubibi.ai.ragent.mcp.executor.McpToolSchema.array;
import static com.zhoubibi.ai.ragent.mcp.executor.McpToolSchema.integer;
import static com.zhoubibi.ai.ragent.mcp.executor.McpToolSchema.string;

@Slf4j
@Component
@ConditionalOnProperty(prefix = "ragent.emall", name = "enabled", havingValue = "true")
public class EmallActionMcpExecutor {
    private final EmallMcpIdentity identity;
    private final URI apiBase;
    private final URI storeOrigin;
    private final EmallOrderMapper orders;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

    public EmallActionMcpExecutor(EmallMcpIdentity identity, EmallOrderMapper orders,
                                  @Value("${ragent.emall.api-base-url}") URI apiBase,
                                  @Value("${ragent.emall.store-origin}") URI storeOrigin) {
        this.orders = orders;
        this.storeOrigin = storeOrigin;
        this.identity = identity;
        this.apiBase = apiBase;
    }

    @Bean
    public SyncToolSpecification emallCancelOrderToolSpecification() {
        return specification("emall_cancel_order", "cancel-order",
                "取消当前用户的待付款订单。先按 pending_payment 筛选本人订单，有多个候选时必须让用户选择，禁止猜测单号或自动改为退款。只有用户明确要取消时才提出此操作。取消后由商城回补库存并释放用券。",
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
                "用户明确要求购买时，先用 emall_preview_order 试算，使用该次试算返回的 previewId 提请用户确认。"
                        + "每次仅提交一笔。成功后原样展示商城付款链接，不代付。条件有变化时重新试算并确认。",
                McpToolSchema.object().required(string("previewId", "5 分钟内本人的试算凭证 UUID").title("试算凭证")));
    }

    @Bean
    public SyncToolSpecification emallQueryAddresses() {
        return specification("emall_query_addresses", "query-addresses",
                "购买前查询本人脱敏收货地址和地址 ID。有多个地址且没有唯一默认时请用户选择。无地址时展示新增地址链接。",
                McpToolSchema.object(), true);
    }

    @Bean
    public SyncToolSpecification emallPreviewOrder() {
        return specification("emall_preview_order", "preview-order",
                "购买前先查询 SKU、本人地址和可用券，再试算应付金额。规格不明确时请用户选择。"
                        + "默认选最省的可用券。不下单、不扣库存。用户明确要购买时继续调用 emall_create_order 请求确认。",
                McpToolSchema.object()
                        .required(array("items", "本订单商品与规格各自的购买件数",
                                McpToolSchema.object()
                                        .required(integer("skuId", "已核对的 SKU 规格 ID").title("规格 ID"))
                                        .required(integer("productCount", "该规格购买件数，1 至 100").title("购买件数")))
                                .title("订单商品"))
                        .optional(integer("addressId", "本人选定的地址 ID，省略时使用唯一地址或唯一默认地址"))
                        .optional(integer("userCouponId", "领券记录 ID，0 表示不用券，省略则自动推荐最省的券")), true);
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
        return specification(tool, endpoint, description, input, false);
    }

    private SyncToolSpecification specification(String tool, String endpoint, String description,
                                                McpToolSchema input, boolean readOnly) {
        return SyncToolSpecification.builder()
                .tool(Tool.builder().name(tool).description(description).inputSchema(input.build())
                        .annotations(readOnly ? McpToolAnnotations.READ_ONLY : McpToolAnnotations.WRITE).build())
                .callHandler((exchange, request) -> handleCall(tool, endpoint, request))
                .build();
    }

    private CallToolResult handleCall(String tool, String endpoint, CallToolRequest request) {
        var user = identity.userId(request, tool);
        if (user.isEmpty()) {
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
                return McpToolResults.error("商城身份验证失败，请从商城重新进入客服。若持续失败，请检查三端 MCP 签名配置。");
            }
            if (status >= 400 && status < 500) {
                JsonNode result = json.readTree(response.body());
                return McpToolResults.error(result.path("message").asText("商城拒绝了本次操作，请检查订单状态和参数。"));
            }
            if (status == 200) {
                JsonNode result = json.readTree(response.body());
                String message = result.path("message").asText();
                String path = result.path("path").asText();
                if (path.equals("/address") || path.matches("/orders[?]orderSn=[a-zA-Z0-9_-]+")) {
                    String label = result.path("label").asText("新增收货地址");
                    message += "\n[" + label + "](" + storeOrigin.resolve(path) + ")";
                }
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
        // HTTP 超时可能发生在事务提交之后。只按本次试算 ID 或确切单号回查，不重放写请求。
        if (!Thread.currentThread().isInterrupted() && (tool.equals("emall_create_order") || tool.equals("emall_cancel_order"))) {
            try {
                boolean creating = tool.equals("emall_create_order");
                var args = McpToolResults.args(request);
                var found = creating
                        ? orders.selectByPreviewId(user.getAsLong(), String.valueOf(args.get("previewId")))
                        : orders.selectByOrderSn(user.getAsLong(), String.valueOf(args.get("orderSn")));
                if (found.isPresent()) {
                    var order = found.get();
                    String state = "回查订单 " + order.orderSn() + "，当前状态：" + EmallOrderSupport.orderStatus(order.status());
                    if (!creating && !Integer.valueOf(4).equals(order.status())) return McpToolResults.error(state);
                    if (creating && Integer.valueOf(0).equals(order.status())) {
                        state += "，应付 ¥" + order.totalAmount() + "\n[前往付款](" + storeOrigin.resolve("/orders?orderSn=" + order.orderSn()) + ")";
                    }
                    return McpToolResults.success(state);
                }
            } catch (DataAccessException e) {
                log.warn("商城订单回查失败, tool={}", tool);
            }
        }
        return McpToolResults.error("商城服务暂不可用，未确认操作结果。涉及订单时先用 emall_query_order 核对实际状态，禁止自动重复提交。");
    }
}
