# E-MALL 买家帮助中心编制说明

首批内容覆盖订单与支付、发货与收货、退款与售后、优惠券与结算、账号与收货地址。每篇包含 5 个常见问题，按页面入口、适用状态和操作结果编写。

## 资料来源

- 买家端订单状态、按钮和物流弹窗，以及服务端允许的状态变更。 [买家订单页](../emall-client/src/views/order/list.vue) · [订单状态规则](../mall-backend/src/main/java/com/zhoubibi/emall/service/OrderStatusPolicy.java)
- 购物车结算、付款弹窗、地址和优惠券选择，以及服务端金额校验和超时取消。 [购物车](../emall-client/src/views/cart/index.vue) · [结算页](../emall-client/src/views/order/checkout.vue) · [订单服务](../mall-backend/src/main/java/com/zhoubibi/emall/service/OrderService.java)
- 首页领券、领券接口、登录与地址管理。 [商城首页](../emall-client/src/views/home/index.vue) · [领券服务](../mall-backend/src/main/java/com/zhoubibi/emall/controller/CouponController.java) · [登录页](../emall-client/src/views/login/index.vue) · [收货地址页](../emall-client/src/views/user/address.vue)
- 退款审核操作和 AI 客服可查询的订单信息。 [运营订单页](../emall-admin/src/views/order/index.vue) · [E-MALL MCP 工具](manuals/EMALL_MCP_TOOLS.md)

## 待确认

退款审核和到账时效、退货运费、七天无理由适用范围、真实支付和物流的接入口径。首批问答仅描述已核对的页面操作、订单状态和现有演示范围。
