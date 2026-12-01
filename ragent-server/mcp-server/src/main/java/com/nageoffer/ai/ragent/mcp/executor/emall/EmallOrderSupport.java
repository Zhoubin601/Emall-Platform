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
import com.nageoffer.ai.ragent.mcp.executor.McpToolResults;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;

final class EmallOrderSupport {

    static final int MAX_ORDER_SN_LENGTH = 64;

    private EmallOrderSupport() {
    }

    static String orderSn(CallToolRequest request) {
        return StrUtil.trimToNull(MapUtil.getStr(McpToolResults.args(request), "orderSn"));
    }

    static CallToolResult loginRequired() {
        return McpToolResults.error("无法确认商城账号，请从 E-MALL 商城客服入口登录后重试。");
    }

    static CallToolResult orderNotFound() {
        return McpToolResults.success("在当前商城账号下未找到该订单，请确认订单编号。");
    }

    static String orderStatus(Integer status) {
        if (status == null) {
            return "未知状态";
        }
        return switch (status) {
            case 0 -> "待付款";
            case 1 -> "待发货";
            case 2 -> "已发货（待收货）";
            case 3 -> "交易完成";
            case 4 -> "已取消";
            case 5 -> "已退款";
            case 6 -> "退款审核中";
            default -> "未知状态";
        };
    }
}
