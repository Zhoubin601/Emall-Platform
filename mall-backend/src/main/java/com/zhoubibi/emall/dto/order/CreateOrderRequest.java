package com.zhoubibi.emall.dto.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record CreateOrderRequest(
        Long userCouponId,
        @NotEmpty(message = "订单至少需要一件商品")
        List<@NotNull @Valid CreateOrderItemRequest> items,
        Long addressId) {
    public CreateOrderRequest(Long userCouponId, List<CreateOrderItemRequest> items) {
        this(userCouponId, items, null);
    }
}
