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

import com.nageoffer.ai.ragent.mcp.executor.McpToolException;
import com.nageoffer.ai.ragent.mcp.executor.McpToolResults;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;

import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;

final class EmallToolSupport {

    static final DateTimeFormatter MALL_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private static final BigDecimal MAX_AMOUNT = new BigDecimal("99999999.99");

    private EmallToolSupport() {
    }

    static CallToolResult loginRequired() {
        return McpToolResults.error("无法确认商城账号，请从 E-MALL 商城客服入口登录后重试。");
    }

    static String listHeading(String unit, long total, int shown) {
        return total > shown
                ? "共 %d %s，列出前 %d %s，其余 %d %s未列出。\n".formatted(total, unit, shown, unit, total - shown, unit)
                : "共 %d %s。\n".formatted(shown, unit);
    }

    static Long positiveId(Object value, String label) {
        if (value == null) {
            return null;
        }
        try {
            long id = new BigDecimal(value.toString()).longValueExact();
            if (id > 0) {
                return id;
            }
        } catch (NumberFormatException | ArithmeticException ignored) {
        }
        throw new McpToolException(label + "必须是正整数。");
    }

    static BigDecimal amount(Object value, String label) {
        if (value == null) {
            return null;
        }
        try {
            BigDecimal amount = new BigDecimal(value.toString());
            if (amount.signum() >= 0 && amount.scale() <= 2
                    && amount.compareTo(MAX_AMOUNT) <= 0) {
                return amount.setScale(2);
            }
        } catch (NumberFormatException | ArithmeticException ignored) {
        }
        throw new McpToolException(label + "须在 0 到 99999999.99 元之间，最多保留两位小数。");
    }
}
