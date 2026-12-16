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
import io.agentscope.core.agent.RuntimeContext;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Component
public class EmallMcpCredentials {

    private static final String ASSERTION_KEY = "com.zhoubibi.ai.ragent/emallAssertion";
    private static final String AUDIENCE = "emall-mcp";
    private static final long VALIDITY_SECONDS = 60;

    private final byte[] key;

    public EmallMcpCredentials(@Value("${EMALL_MCP_SECRET:}") String secret) {
        key = secret.isBlank() ? new byte[0] : secret.getBytes(StandardCharsets.UTF_8);
        if (key.length > 0 && key.length < 32) {
            throw new IllegalArgumentException("EMALL_MCP_SECRET 至少需要 32 字节");
        }
    }

    public void bind(RuntimeContext context, Long mallUserId) {
        if (key.length > 0 && mallUserId != null && mallUserId > 0) {
            context.put(Invocation.class, new Invocation(mallUserId));
        }
    }

    public final class Invocation {

        private final long mallUserId;

        private Invocation(long mallUserId) {
            this.mallUserId = mallUserId;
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
