package com.zhoubibi.emall.controller;

import com.zhoubibi.emall.entity.User;
import com.zhoubibi.emall.mapper.UserMapper;
import com.zhoubibi.emall.security.AuthenticatedUser;
import com.zhoubibi.emall.security.AuthorizationService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.UUID;

@RestController
@RequestMapping("/api/ragent-sso")
public class RagentSsoController {
    private final AuthorizationService authorization;
    private final UserMapper userMapper;
    private final StringRedisTemplate redis;
    private final String secret;

    public RagentSsoController(
            AuthorizationService authorization,
            UserMapper userMapper,
            StringRedisTemplate redis,
            @Value("${RAGENT_SSO_SECRET:}") String secret
    ) {
        this.authorization = authorization;
        this.userMapper = userMapper;
        this.redis = redis;
        this.secret = secret;
    }

    @PostMapping("/ticket")
    public Ticket issue(@RequestBody IssueRequest request, Authentication authentication) {
        if (secret.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "客服登录尚未配置");
        }
        if (request.challenge() == null || !request.challenge().matches("[a-f0-9]{64}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "无效的校验值");
        }

        Long mallUserId = authorization.currentUser(authentication).id();
        String code = UUID.randomUUID().toString();
        redis.opsForValue().set(key(code, request.challenge()),
                mallUserId.toString(), Duration.ofSeconds(60));
        return new Ticket(code);
    }

    @PostMapping("/redeem")
    public Redeemed redeem(
            @RequestHeader(value = "X-Ragent-Sso-Secret", defaultValue = "") String suppliedSecret,
            @RequestBody RedeemRequest request
    ) throws NoSuchAlgorithmException {
        if (secret.isBlank() || !MessageDigest.isEqual(
                secret.getBytes(StandardCharsets.UTF_8),
                suppliedSecret.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "无权兑换票据");
        }

        if (request.code() == null || !request.code().matches("[a-f0-9-]{36}")
                || request.verifier() == null || !request.verifier().matches("[a-f0-9]{64}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "无效的票据参数");
        }

        byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(request.verifier().getBytes(StandardCharsets.UTF_8));
        String challenge = HexFormat.of().formatHex(digest);
        String mallUserId = redis.opsForValue().getAndDelete(key(request.code(), challenge));
        if (mallUserId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "票据无效或已过期");
        }

        User user = userMapper.selectById(Long.valueOf(mallUserId));
        if (user == null || Integer.valueOf(0).equals(user.getStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "商城账号不可用");
        }
        AuthenticatedUser account = new AuthenticatedUser(user.getId(), user.getUsername(), user.getRole());
        return new Redeemed(account.id(), account.isAdmin());
    }

    private String key(String code, String challenge) {
        return "emall:ragent-sso:" + code + ":" + challenge;
    }

    public record IssueRequest(String challenge) {}
    public record Ticket(String code) {}
    public record RedeemRequest(String code, String verifier) {}
    public record Redeemed(Long mallUserId, boolean administrator) {}
}
