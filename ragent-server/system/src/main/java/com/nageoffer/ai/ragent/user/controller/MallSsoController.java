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

package com.nageoffer.ai.ragent.user.controller;

import com.nageoffer.ai.ragent.framework.convention.Result;
import com.nageoffer.ai.ragent.framework.exception.ClientException;
import com.nageoffer.ai.ragent.framework.web.Results;
import com.nageoffer.ai.ragent.user.controller.vo.LoginVO;
import com.nageoffer.ai.ragent.user.service.AuthService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@RestController
public class MallSsoController {
    private final AuthService authService;
    private final RestClient mallClient;
    private final String secret;

    public MallSsoController(
            AuthService authService,
            @Value("${MALL_SSO_BASE_URL:http://localhost:8080}") String mallBaseUrl,
            @Value("${RAGENT_SSO_SECRET:}") String secret
    ) {
        this.authService = authService;
        this.secret = secret;

        var requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(2000);
        requestFactory.setReadTimeout(3000);
        this.mallClient = RestClient.builder()
                .baseUrl(mallBaseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    @PostMapping("/auth/mall/exchange")
    public Result<LoginVO> exchange(@RequestBody ExchangeRequest request) {
        if (secret.isBlank()) {
            throw new ClientException("客服登录尚未配置");
        }

        Redeemed redeemed;
        try {
            redeemed = mallClient.post()
                    .uri("/api/ragent-sso/redeem")
                    .header("X-Ragent-Sso-Secret", secret)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(Redeemed.class);
        } catch (RestClientException exception) {
            throw new ClientException("客服票据兑换失败，请从商城重新进入");
        }

        if (redeemed == null || redeemed.mallUserId() == null) {
            throw new ClientException("客服票据兑换结果为空");
        }
        if (redeemed.administrator() == null) {
            throw new ClientException("客服票据缺少商城账号角色，请更新商城后端");
        }
        return Results.success(authService.loginFromMall(redeemed.mallUserId(), redeemed.administrator()));
    }

    public record ExchangeRequest(String code, String verifier) {}
    public record Redeemed(Long mallUserId, Boolean administrator) {}
}
