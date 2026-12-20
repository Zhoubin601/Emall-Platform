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

package com.zhoubibi.ai.ragent.agent.tool;

import cn.hutool.jwt.JWT;
import cn.hutool.jwt.signers.JWTSignerUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.zhoubibi.ai.ragent.agent.dto.AgentConfirmCall;
import com.zhoubibi.ai.ragent.agent.dto.AgentConfirmField;
import io.agentscope.core.agent.RuntimeContext;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
public class EmallMcpCredentials {

    private static final String ASSERTION_KEY = "com.zhoubibi.ai.ragent/emallAssertion";
    private static final String AUDIENCE = "emall-mcp";
    private static final long VALIDITY_SECONDS = 60;

    private final byte[] key;
    private static final ObjectMapper JSON = new ObjectMapper().enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS);
    private static final HttpClient CLIENT = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
    @Value("${EMALL_MCP_API_BASE_URL:http://localhost:8080}")
    private URI mallBase;

    public record Approval(String messageId, List<AgentConfirmCall> calls) {}

    public Invocation invocation(Long mallUserId) {
        return key.length > 0 && mallUserId != null && mallUserId > 0 ? new Invocation(mallUserId) : null;
    }

    public EmallMcpCredentials(@Value("${EMALL_MCP_SECRET:}") String secret) {
        key = secret.isBlank() ? new byte[0] : secret.getBytes(StandardCharsets.UTF_8);
        if (key.length > 0 && key.length < 32) {
            throw new IllegalArgumentException("EMALL_MCP_SECRET 至少需要 32 字节");
        }
    }

    public void bind(RuntimeContext context, Long mallUserId) {
        Invocation invocation = invocation(mallUserId);
        if (invocation != null) context.put(Invocation.class, invocation);
    }

    public final class Invocation {

        private final long mallUserId;

        private Invocation(long mallUserId) {
            this.mallUserId = mallUserId;
        }

        private String binding(String tool, String callId, Map<String, Object> input) {
            try {
                String canonical = JSON.writeValueAsString(List.of(mallUserId, tool, callId, input));
                return JWTSignerUtil.hs256(key).sign("confirm", canonical);
            } catch (IOException e) {
                throw new IllegalArgumentException("无法识别操作参数", e);
            }
        }

        public void prepare(AgentConfirmCall call, Map<String, Object> input) {
            String tool = call.getName();
            if (input == null || input.isEmpty()) {
                call.setBlockedReason("缺少操作参数，请重新提问");
                return;
            }
            call.setMallBinding(binding(tool, call.getToolCallId(), input));
            if (!tool.equals("emall_create_order") && !tool.equals("emall_cancel_order")) return;
            Object id = input.get(tool.equals("emall_create_order") ? "previewId" : "orderSn");
            if (!(id instanceof String value) || value.isBlank() || input.size() != 1) {
                call.setBlockedReason("请先重新试算或核对订单编号");
                return;
            }
            try {
                var request = HttpRequest.newBuilder(mallBase.resolve("/api/internal/ragent-mcp/confirm-summary"))
                        .timeout(Duration.ofSeconds(4))
                        .header("Content-Type", "application/json")
                        .header("X-Emall-Mcp-Assertion", (String) metadata("emall_confirm_summary").get(ASSERTION_KEY))
                        .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(Map.of("tool", tool, "id", value))))
                        .build();
                var response = CLIENT.send(request, HttpResponse.BodyHandlers.ofString());
                var data = JSON.readTree(response.body());
                if (response.statusCode() != 200 || !data.hasNonNull("商品与规格")
                        || !data.hasNonNull(tool.equals("emall_create_order") ? "实际应付" : "订单编号")) {
                    call.setBlockedReason(data.path("message").asText("商城未能核实订单，请重新查询"));
                    return;
                }
                var fields = new ArrayList<AgentConfirmField>();
                data.fields().forEachRemaining(entry -> fields.add(new AgentConfirmField(
                        entry.getKey(), entry.getKey(), entry.getValue().asText())));
                call.setFields(fields);
                call.setArguments(null);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                call.setBlockedReason("订单核验已中断，请重新提问");
            } catch (IOException | RuntimeException e) {
                call.setBlockedReason("无法连接商城核实订单，请稍后重新提问");
            }
        }

        boolean approved(Approval approval, String tool, String callId, Map<String, Object> input) {
            if (approval == null || approval.messageId() == null || callId == null || input == null) return false;
            String expected = binding(tool, callId, input);
            return approval.calls().stream().anyMatch(call -> callId.equals(call.getToolCallId())
                    && tool.equals(call.getName()) && call.getBlockedReason() == null
                    && expected.equals(call.getMallBinding()));
        }

        Map<String, Object> metadata(String toolName) {
            String token = JWT.create()
                    .setPayload("aud", AUDIENCE)
                    .setPayload("sub", Long.toString(mallUserId))
                    .setPayload("jti", UUID.randomUUID().toString())
                    .setPayload("tool", toolName)
                    .setPayload("exp", Instant.now().plusSeconds(VALIDITY_SECONDS).getEpochSecond())
                    .sign(JWTSignerUtil.hs256(key));
            return Map.of(ASSERTION_KEY, token);
        }
    }
}
