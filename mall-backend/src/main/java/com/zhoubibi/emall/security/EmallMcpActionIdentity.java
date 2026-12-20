package com.zhoubibi.emall.security;

import com.zhoubibi.emall.entity.User;
import com.zhoubibi.emall.mapper.UserMapper;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

@Component
@lombok.extern.slf4j.Slf4j
public class EmallMcpActionIdentity {
    private final JwtParser parser;
    private final UserMapper userMapper;

    public EmallMcpActionIdentity(@Value("${EMALL_MCP_SECRET:}") String secret, UserMapper userMapper) {
        byte[] key = secret.getBytes(StandardCharsets.UTF_8);
        if (secret.isBlank()) log.warn("未配置 EMALL_MCP_SECRET，商城 MCP 内部接口不可用");
        else if (key.length < 32) throw new IllegalArgumentException("EMALL_MCP_SECRET 至少需要 32 字节");
        this.parser = secret.isBlank() ? null : Jwts.parser()
                .sig().clear().add(Jwts.SIG.HS256).and()
                .verifyWith(Keys.hmacShaKeyFor(key)).requireAudience("emall-mcp").build();
        this.userMapper = userMapper;
    }

    public Actor require(String token, String tool) {
        if (parser == null || token == null || token.length() > 1024) {
            throw unauthorized();
        }
        long userId;
        String requestKey;
        try {
            Claims claims = parser.parseSignedClaims(token).getPayload();
            if (!tool.equals(claims.get("tool", String.class)) || claims.getExpiration() == null
                    || claims.getExpiration().toInstant().isAfter(Instant.now().plusSeconds(60))) {
                throw unauthorized();
            }
            userId = Long.parseLong(claims.getSubject());
            requestKey = UUID.fromString(claims.getId() == null ? "" : claims.getId()).toString();
        } catch (JwtException | IllegalArgumentException invalidToken) {
            throw unauthorized();
        }
        if (userId <= 0) throw unauthorized();
        User user = userMapper.selectById(userId);
        if (user == null || Integer.valueOf(0).equals(user.getStatus())) {
            throw unauthorized();
        }
        return new Actor(userId, requestKey);
    }

    private ResponseStatusException unauthorized() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "商城工具身份未通过校验");
    }

    public record Actor(long userId, String requestKey) {}
}
