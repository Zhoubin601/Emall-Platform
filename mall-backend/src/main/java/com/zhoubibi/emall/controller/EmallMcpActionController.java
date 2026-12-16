package com.zhoubibi.emall.controller;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.zhoubibi.emall.dto.order.CreateOrderRequest;
import com.zhoubibi.emall.entity.Order;
import com.zhoubibi.emall.mapper.OrderMapper;
import com.zhoubibi.emall.security.EmallMcpActionIdentity;
import com.zhoubibi.emall.service.FeedbackService;
import com.zhoubibi.emall.service.OrderService;
import com.zhoubibi.emall.service.OrderStatusPolicy;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.Objects;

@RestController
@RequestMapping("/api/internal/ragent-mcp")
@RequiredArgsConstructor
public class EmallMcpActionController {
    private static final String ASSERTION_HEADER = "X-Emall-Mcp-Assertion";

    private final EmallMcpActionIdentity identity;
    private final OrderMapper orderMapper;
    private final OrderService orderService;
    private final FeedbackService feedbackService;

    @PostMapping("/cancel-order")
    public Map<String, String> cancelOrder(@RequestHeader(ASSERTION_HEADER) String token,
                                           @Valid @RequestBody OrderRequest request) {
        return changeStatus(identity.require(token, "emall_cancel_order").userId(), request.orderSn(),
                OrderStatusPolicy.CANCELLED, "已取消");
    }

    @PostMapping("/request-refund")
    public Map<String, String> requestRefund(@RequestHeader(ASSERTION_HEADER) String token,
                                              @Valid @RequestBody OrderRequest request) {
        return changeStatus(identity.require(token, "emall_request_refund").userId(), request.orderSn(),
                OrderStatusPolicy.REFUND_REQUESTED, "退款审核中");
    }

    @PostMapping("/create-order")
    public Map<String, String> createOrder(@RequestHeader(ASSERTION_HEADER) String token,
                                           @Valid @RequestBody CreateOrderRequest request) {
        var actor = identity.require(token, "emall_create_order");
        var creation = orderService.createOrder(request, actor.userId(), actor.requestKey());
        Order order = orderMapper.selectById(creation.orderId());
        return result("订单 " + order.getOrderSn() + " 已创建，应付 ¥" + creation.totalAmount().toPlainString()
                + "，请在商城订单页查看及付款。");
    }

    @PostMapping("/submit-feedback")
    public Map<String, String> submitFeedback(@RequestHeader(ASSERTION_HEADER) String token,
                                               @Valid @RequestBody FeedbackRequest request) {
        var actor = identity.require(token, "emall_submit_feedback");
        feedbackService.submit(FeedbackService.prepare(request.type(), request.content()), actor.userId(), actor.requestKey());
        return result("反馈已提交，可在商城查看客服回复。");
    }

    private Map<String, String> changeStatus(long userId, String orderSn, int targetStatus, String state) {
        Order order = orderMapper.selectOne(new LambdaQueryWrapper<Order>()
                .eq(Order::getUserId, userId)
                .eq(Order::getOrderSn, orderSn.trim()).last("LIMIT 1"));
        if (order == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "在当前商城账号下未找到该订单");
        }
        if (order.getStatus() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "订单缺少有效状态");
        }
        if (!Objects.equals(order.getStatus(), targetStatus)) {
            orderService.changeStatus(order, targetStatus, false);
        }
        return result("订单 " + order.getOrderSn() + " 当前状态：" + state + "。");
    }

    private Map<String, String> result(String message) {
        return Map.of("message", message);
    }

    public record OrderRequest(@NotBlank @Size(max = 64) String orderSn) {}
    public record FeedbackRequest(@NotBlank @Size(max = 50) String type,
                                  @NotBlank @Size(max = 1000) String content) {}
}
