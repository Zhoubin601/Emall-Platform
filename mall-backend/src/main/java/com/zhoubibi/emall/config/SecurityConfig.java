package com.zhoubibi.emall.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zhoubibi.emall.security.JwtAuthenticationFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Configuration
public class SecurityConfig {
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            JwtAuthenticationFilter jwtAuthenticationFilter,
            ObjectMapper objectMapper) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(
                                "/api/user/login",
                                "/api/user/adminLogin",
                                "/api/user/register",
                                "/api/user/sendCode",
                                "/api/user/resetPassword",
                                "/uploads/**").permitAll()
                        .requestMatchers(HttpMethod.GET,
                                "/api/product/list",
                                "/api/product/detail/**",
                                "/api/product/batch",
                                "/api/product/hotSearches",
                                "/api/product/skus/**",
                                "/api/category/list",
                                "/api/ad/active",
                                "/api/comment/list/*",
                                "/api/coupon/list",
                                "/api/interaction/notice/active").permitAll()
                        .requestMatchers(HttpMethod.POST,"/api/ragent-sso/redeem", "/api/product/searchRecord").permitAll()
                        .requestMatchers(
                                "/api/user/list",
                                "/api/user/add").hasRole("SUPER_ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/internal/ragent-mcp/cancel-order",
                                "/api/internal/ragent-mcp/query-addresses", "/api/internal/ragent-mcp/preview-order",
                                "/api/internal/ragent-mcp/confirm-summary",
                                "/api/internal/ragent-mcp/request-refund", "/api/internal/ragent-mcp/create-order",
                                "/api/internal/ragent-mcp/submit-feedback").permitAll()
                        .requestMatchers(HttpMethod.DELETE, "/api/user/**").hasRole("SUPER_ADMIN")
                        .requestMatchers(
                                "/api/dashboard/**",
                                "/api/product/add",
                                "/api/product/update",
                                "/api/product/cancelPromo/**",
                                "/api/product/delete/**",
                                "/api/product/export",
                                "/api/product/import",
                                "/api/product/sync-inventory",
                                "/api/sku/**",
                                "/api/category/add",
                                "/api/category/update",
                                "/api/category/delete/**",
                                "/api/ad/list",
                                "/api/ad/add",
                                "/api/ad/update",
                                "/api/ad/delete/**",
                                "/api/order/list",
                                "/api/order/export",
                                "/api/comment/list",
                                "/api/interaction/feedback/list",
                                "/api/interaction/feedback/reply",
                                "/api/interaction/chat/user-list",
                                "/api/interaction/notice/list",
                                "/api/interaction/notice/add",
                                "/api/interaction/notice/update",
                                "/api/interaction/notice/delete/**",
                                "/api/file/uploadCommon").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, exception) ->
                                writeError(request, response, objectMapper,
                                        HttpServletResponse.SC_UNAUTHORIZED,
                                        "AUTHENTICATION_REQUIRED", "请先登录或重新登录"))
                        .accessDeniedHandler((request, response, exception) ->
                                writeError(request, response, objectMapper,
                                        HttpServletResponse.SC_FORBIDDEN,
                                        "ACCESS_DENIED", "没有权限执行此操作")))
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    private static void writeError(
            HttpServletRequest request,
            HttpServletResponse response,
            ObjectMapper objectMapper,
            int status,
            String code,
            String message) throws java.io.IOException {
        response.setStatus(status);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timestamp", Instant.now());
        body.put("status", status);
        body.put("code", code);
        body.put("message", message);
        body.put("path", request.getRequestURI());
        body.put("violations", java.util.List.of());
        objectMapper.writeValue(response.getWriter(), body);
    }
}
