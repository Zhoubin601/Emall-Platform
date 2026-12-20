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
import cn.hutool.jwt.JWTValidator;
import cn.hutool.jwt.signers.JWTSignerUtil;
import com.zhoubibi.ai.ragent.agent.dto.AgentConfirmCall;
import com.zhoubibi.ai.ragent.agent.skill.AgentSkillMaskingMiddleware;
import io.modelcontextprotocol.spec.McpSchema.ToolAnnotations;
import com.zhoubibi.ai.ragent.agent.tool.AgentMcpClients.RemoteTool;
import com.zhoubibi.ai.ragent.agent.tool.AgentToolCatalog.McpToolBinding;
import io.agentscope.core.agent.RuntimeContext;
import io.agentscope.core.message.TextBlock;
import io.agentscope.core.message.ToolResultBlock;
import io.agentscope.core.message.ToolResultState;
import io.agentscope.core.message.ToolUseBlock;
import io.agentscope.core.tool.ToolCallParam;
import io.agentscope.core.tool.mcp.McpClientWrapper;
import io.agentscope.core.tool.mcp.McpMeta;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import io.modelcontextprotocol.spec.McpSchema.JsonSchema;
import io.modelcontextprotocol.spec.McpSchema.TextContent;
import io.modelcontextprotocol.spec.McpSchema.Tool;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.CancellationException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class McpToolProxyTest {

    private static final String TOOL_ID = "query_order";
    private McpClientWrapper client;
    private McpToolProxy tool;

    @BeforeEach
    void setUp() {
        client = mock(McpClientWrapper.class);
        when(client.getName()).thenReturn("default");
        Tool definition = Tool.builder()
                .name(TOOL_ID)
                .description("查询订单")
                .inputSchema(new JsonSchema("object", Map.of(), List.of(), null, null, null))
                .build();
        tool = new McpToolProxy(McpToolBinding.of(TOOL_ID, "订单查询", "查询订单", false,
                new RemoteTool(definition, client)));
    }

    @Test
    void shouldPassIdentityThroughAgentScopeMeta() {
        when(client.callTool(eq(TOOL_ID), anyMap(), anyMap())).thenReturn(Mono.just(CallToolResult.builder()
                .content(List.of(new TextContent("订单查询结果")))
                .isError(false)
                .build()));
        RuntimeContext context = RuntimeContext.builder()
                .userId("2001")
                .put(McpMeta.class, new McpMeta(AgentMcpMeta.ofUser("2001")))
                .build();

        assertThat(Objects.requireNonNull(tool.callAsync(param(context)).block()).getState()).isEqualTo(ToolResultState.SUCCESS);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> meta = ArgumentCaptor.forClass(Map.class);
        verify(client).callTool(eq(TOOL_ID), anyMap(), meta.capture());
        assertThat(meta.getValue()).containsEntry(AgentMcpMeta.USER_ID_KEY, "2001");
    }

    @Test
    void shouldSignMallAccountFromRuntimeInsteadOfToolArguments() {
        String mallToolId = "emall_query_order";
        String secret = "test-key-for-emall-mcp-signatures-only";
        Tool definition = Tool.builder().name(mallToolId).description("商城订单")
                .annotations(new ToolAnnotations(null, true, false, true, false, null))
                .inputSchema(new JsonSchema("object", Map.of(), List.of(), null, null, null))
                .build();
        McpToolProxy mallTool = new McpToolProxy(McpToolBinding.of(mallToolId, "商城订单", null, false,
                new RemoteTool(definition, client)));
        when(client.callTool(eq(mallToolId), anyMap(), anyMap())).thenReturn(Mono.just(CallToolResult.builder()
                .content(List.of(new TextContent("商城订单查询结果"))).isError(false).build()));
        RuntimeContext context = RuntimeContext.builder()
                .put(McpMeta.class, new McpMeta(AgentMcpMeta.ofUser("2001")))
                .build();
        new EmallMcpCredentials(secret).bind(context, 42L);

        mallTool.callAsync(param(context)).block();

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> meta = ArgumentCaptor.forClass(Map.class);
        verify(client).callTool(eq(mallToolId), anyMap(), meta.capture());
        String key = "com.zhoubibi.ai.ragent/emallAssertion";
        assertThat(meta.getValue()).containsOnlyKeys(key);
        JWT jwt = JWT.of((String) meta.getValue().get(key));
        JWTValidator.of(jwt).validateAlgorithm(JWTSignerUtil.hs256(secret.getBytes(StandardCharsets.UTF_8))).validateDate();
        assertThat(jwt.getPayload("sub")).isEqualTo("42");
        assertThat(jwt.getPayload("tool")).isEqualTo(mallToolId);
    }

    @Test
    void shouldRejectMaskedToolBeforeRemoteCall() {
        RuntimeContext context = RuntimeContext.builder().build();
        context.put(AgentSkillMaskingMiddleware.MASKED_TOOLS_ATTRIBUTE, Set.of(TOOL_ID));

        ToolResultBlock result = tool.callAsync(param(context)).block();
        assert result != null;
        assertThat(result.getState()).isEqualTo(ToolResultState.ERROR);
        assertThat(result.getOutput()).singleElement().isInstanceOfSatisfying(TextBlock.class,
                text -> assertThat(text.getText()).isEqualTo(
                        "该工具尚未解锁。请根据当前任务，从 load_skill 的技能清单中选择并加载对应手册，再调用此工具。"));
        verify(client, never()).callTool(eq(TOOL_ID), anyMap(), anyMap());
    }

    @Test
    void shouldKeepRemoteFailureAndCancellationDistinct() {
        when(client.callTool(eq(TOOL_ID), anyMap(), anyMap()))
                .thenReturn(Mono.error(new IllegalStateException("connection refused")))
                .thenReturn(Mono.error(new CancellationException("stopped")));

        RuntimeContext context = RuntimeContext.builder().build();
        assertThat(Objects.requireNonNull(tool.callAsync(param(context)).block()).getState()).isEqualTo(ToolResultState.ERROR);
        assertThat(Objects.requireNonNull(tool.callAsync(param(context)).block()).getState()).isEqualTo(ToolResultState.INTERRUPTED);
    }

    @Test
    void mallWriteRequiresTheApprovedAccountCallAndUnchangedArguments() {
        String name = "emall_request_refund";
        var definition = Tool.builder().name(name).description("商城退款")
                .annotations(new ToolAnnotations(null, false, false, false, false, null))
                .inputSchema(new JsonSchema("object", Map.of(), List.of(), null, null, null)).build();
        var proxy = new McpToolProxy(McpToolBinding.of(name, "商城退款", null, false, new RemoteTool(definition, client)));
        var credentials = new EmallMcpCredentials("test-key-for-emall-mcp-signatures-only");
        var context = RuntimeContext.builder().build();
        credentials.bind(context, 42L);
        var call = AgentConfirmCall.builder().name(name).toolCallId("call-1").build();
        Map<String, Object> args = Map.of("orderSn", "S123");
        var invocation = credentials.invocation(42L);
        invocation.prepare(call, args);
        var approval = new EmallMcpCredentials.Approval("message-1", List.of(call));
        var param = ToolCallParam.builder().runtimeContext(context).input(args)
                .toolUseBlock(ToolUseBlock.builder().id("call-1").name(name).input(args).build()).build();
        assertThat(proxy.callAsync(param).block().getState()).isEqualTo(ToolResultState.ERROR);
        verify(client, never()).callTool(eq(name), anyMap(), anyMap());
        assertThat(credentials.invocation(99L).approved(approval, name, "call-1", args)).isFalse();
        assertThat(invocation.approved(approval, name, "call-2", args)).isFalse();
        assertThat(invocation.approved(approval, name, "call-1", Map.of("orderSn", "S124"))).isFalse();
        context.put(EmallMcpCredentials.Approval.class, approval);
        when(client.callTool(eq(name), eq(args), anyMap())).thenReturn(Mono.just(CallToolResult.builder()
                .content(List.of(new TextContent("已提交"))).isError(false).build()));
        assertThat(proxy.callAsync(param).block().getState()).isEqualTo(ToolResultState.SUCCESS);
        call.setBlockedReason("核验失败");
        assertThat(invocation.approved(approval, name, "call-1", args)).isFalse();
    }

    private ToolCallParam param(RuntimeContext context) {
        return ToolCallParam.builder()
                .toolUseBlock(ToolUseBlock.builder().id("call-1").name(TOOL_ID).input(Map.of()).build())
                .input(Map.of("orderNo", "88231"))
                .runtimeContext(context)
                .build();
    }
}
