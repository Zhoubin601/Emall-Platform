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

import cn.hutool.jwt.JWT;
import cn.hutool.jwt.JWTValidator;
import cn.hutool.jwt.signers.JWTSignerUtil;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;

import java.nio.charset.StandardCharsets;
import java.util.OptionalLong;

public class EmallMcpIdentity {

    private static final String ASSERTION_KEY = "com.zhoubibi.ai.ragent/emallAssertion";
    private static final String AUDIENCE = "emall-mcp";

    private final byte[] key;

    public EmallMcpIdentity(String secret) {
        key = secret.getBytes(StandardCharsets.UTF_8);
        if (secret.isBlank() || key.length < 32) {
            throw new IllegalArgumentException("启用商城 MCP 工具需要至少 32 字节的 EMALL_MCP_SECRET");
        }
    }

    String assertion(CallToolRequest request) {
        return request.meta() != null && request.meta().get(ASSERTION_KEY) instanceof String token
                ? token : null;
    }

    public OptionalLong userId(CallToolRequest request, String toolName) {
        String token = assertion(request);
        if (token == null || token.length() > 1024) {
            return OptionalLong.empty();
        }
        try {
            JWT jwt = JWT.of(token);
            JWTValidator.of(jwt).validateAlgorithm(JWTSignerUtil.hs256(key)).validateDate();
            if (!AUDIENCE.equals(jwt.getPayload("aud")) || !toolName.equals(jwt.getPayload("tool"))
                    || !(jwt.getPayload("exp") instanceof Number)
                    || !(jwt.getPayload("sub") instanceof String subject)) {
                return OptionalLong.empty();
            }
            long userId = Long.parseLong(subject);
            return userId > 0 ? OptionalLong.of(userId) : OptionalLong.empty();
        } catch (RuntimeException invalidToken) {
            return OptionalLong.empty();
        }
    }
}
