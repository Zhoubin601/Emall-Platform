# E-MALL 商城客服 MCP 工具

现有 `McpServerApplication` 通过同一个 `/mcp` 提供五个 E-MALL 只读工具和四个需要 Agent 确认的写工具。

| 工具 | 参数 | 返回 |
| --- | --- | --- |
| `emall_query_order` | 可选 `orderSn`。省略时可传 `month`（YYYY-MM）、`scope=refund`、`limit`（默认 5，最多 20） | 当前商城账号的订单编号、状态、金额、下单时间与已记录的商品明细 |
| `emall_query_logistics` | 必填 `orderSn` | 当前商城账号的订单发货状态 |
| `emall_search_products` | 可选 `keyword`、`categoryId`、`maxPrice`、`limit`（默认 5，最多 20） | 匹配的上架商品、规格起价、是否有货和商品页链接。匹配规格有货的商品优先。 |
| `emall_query_sku` | 必填 `productId`，可选 `skuId` 或 `specName` | 最多 20 个匹配规格的当前价格、活动价和可售库存。 |
| `emall_query_my_coupons` | 可选 `subtotal`（用券前商品小计，不含运费）、`limit`（默认 10，最多 20） | 当前账号已领、未用且有效的优惠券。传入小计时按满减门槛筛选，快到期的券优先，同时返回领券记录 ID。 |
| `emall_create_order` | `items`（SKU ID 与购买件数），可选 `userCouponId` | 创建待付款订单并返回订单编号和应付金额。 |
| `emall_cancel_order` | `orderSn` | 取消本人待付款订单并释放库存和关联优惠券。 |
| `emall_request_refund` | `orderSn` | 将本人的已付款或已发货订单提交退款审核。 |
| `emall_submit_feedback` | `type`、`content` | 将反馈交给商城客服。 |

查询结果中，商品的「款」与 SKU 的「项」分别计数，订单商品行与库存使用「件」。搜索截断时会说明总量和省略量。商城现有 MySQL 表提供订单状态。承运商、运单号和实时轨迹需要接入物流数据后才能查询。用户只说「我的快递到哪了」时，Agent 可先用订单工具查找订单编号，再查该单的发货状态。

## Bit 与 E-MALL 能力映射

| Bit 工具 | E-MALL 能力 | 已有接口或数据 | 本次适配 |
| --- | --- | --- | --- |
| `search_product` | 商品搜索与 SKU 详情 | `pms_product`、`pms_sku`、`pms_category` | `emall_search_products`、`emall_query_sku`，按预算、规格与库存查询并说明截断 |
| `query_coupons` | 本人可用券 | `sms_coupon`、`sms_user_coupon` | `emall_query_my_coupons`，按有效期和满减门槛筛选 |
| `query_order` | 本人订单、商品行、金额与状态 | `oms_order`、`oms_order_item` | `emall_query_order`，支持单号、月份与退款筛选 |
| `query_logistics` | 订单发货状态 | `oms_order.status` | `emall_query_logistics`，缺少运单号、承运商和轨迹 |
| `query_cart`、`update_cart` | 当前浏览器购物车 | 商城 Pinia 及 `localStorage.mall_cart` | 缺少服务端用户购物车与同步 API |
| `create_order` | 创建待付款订单 | `OrderService.createOrder` | 使用商城结算页处理收货地址、用券与下单，MCP 支持明确 SKU、件数与优惠券的待付款订单创建 |
| `cancel_order` | 买家取消自己的待付款订单 | `OrderService.changeStatus` | `emall_cancel_order`，沿用库存和券的回补事务 |
| `change_address` | 修改订单收货地址 | 地址簿 `/api/address`，订单无地址快照 | 缺少订单地址数据与修改订单地址的接口 |
| `apply_after_sale`、`query_after_sale` | 申请退款与查询退款状态 | `OrderService.changeStatus`、订单状态 5/6 | `emall_request_refund`、`emall_query_order` 的退款筛选。缺少售后单号、原因、换货或退货记录 |
| `pay_order` | 商城前台支付 | 现有按钮直接更新订单状态 | 缺少支付渠道验签、交易回执、金额核销与退款资金回执，Agent 引导到商城订单页 |
| `submit_ticket` | 提交客服反馈 | `/api/interaction/feedback/submit` | `emall_submit_feedback`，复用商城反馈流程。缺少 Bit 工单优先级和 SLA 数据 |

## 代码分层

```text
POST /mcp → MCP SDK 按工具名调用 Executor
    → EmallOrderMapper / EmallOrderItemMapper / EmallCatalogMapper / EmallCouponMapper
    → E-MALL MySQL
```

| 层 | 职责 |
| --- | --- |
| `executor.emall` | 各 Executor 通过 `@Bean` 注册只读工具。SDK 调用各自的 `callHandler`，由 Executor 校验签名身份和输入，并封装 MCP 返回结果。 |
| `dao.emall.mapper` / `dao.emall.entity` | MyBatis Mapper 执行参数化查询，实体承接数据库结果。订单、物流和个人优惠券按签名声明里的商城用户 ID 限定归属。 |

## 原有订单与物流工具的修改记录

1. 注册商城订单和发货状态工具，沿用现有的工具发现和调用协议。
2. 在 `config.emall` 配置独立的只读 MySQL 连接池。订单列表、详情、商品明细都以商城用户 ID 限定归属。订单不存在或不属于当前商城账号时返回同一提示。
3. 复用 Ragent 登录拦截器已查询的 `t_user.mall_user_id`。Agent 在调用商城工具前，用该值签发 60 秒有效且与工具名绑定的身份声明，经 MCP `_meta` 发出。MCP Server 先验证签名、有效期和工具名，再查询商城数据。模型参数只有订单编号和条数。
4. 随 Ragent 启动升级初始化「E-MALL 商城客服」的两个 MCP 叶子节点。SQL 可重复执行，并保留管理员已有的同名配置。意图树缓存键升级后，Ragent 会从数据库加载新增节点。
5. 移除 Bit 演示业务的 Executor、数据库访问代码、种子 SQL 和专用测试。从 MCP 模块依赖和开发环境初始化中移除 Bit 数据源。
6. 保留商城 Executor 的工具注册和回调。将查询迁移至 MyBatis Mapper，并将订单和商品 Mapper 绑定商城 MySQL 的 `SqlSessionFactory`。

## 本地启用

1. 按主 README 配好商城单点登录。在仓库根目录 `.env` 设置下列值，并让 Ragent 和 MCP 两个运行配置都加载该文件。商城后端的 `.env` 同样需要配置 `EMALL_MCP_SECRET`，其 Flyway 会执行 V7。MySQL URL 使用商城 MySQL 在 **MCP 进程所在环境**可访问的地址和数据库名。

   ```dotenv
   EMALL_MCP_ENABLED=true
   EMALL_MCP_SECRET=<新建的至少 32 字节的随机密钥>
   EMALL_MCP_MYSQL_URL=jdbc:mysql://localhost:3307/emall_db?serverTimezone=Asia/Shanghai
   EMALL_MCP_MYSQL_USERNAME=<对下述商城表有 SELECT 权限的账号>
   EMALL_MCP_MYSQL_PASSWORD=<该账号的密码>
   EMALL_MCP_API_BASE_URL=http://localhost:8080
   EMALL_MCP_STORE_ORIGIN=http://localhost:5173
   ```

   只读 MySQL 账号需要能够查询 `oms_order`、`oms_order_item`、`pms_category`、`pms_product`、`pms_sku`、`sms_coupon` 和 `sms_user_coupon`。原先只开通订单表的账号需要补充商品、分类和优惠券表的 `SELECT` 权限。部署到其他地址时，将 `EMALL_MCP_STORE_ORIGIN` 设为买家浏览器可以访问的商城来源。商城后端和 MCP 进程应使用同一业务时区，以便活动和优惠券使用相同的有效期判断。

2. 先启动或重启 `McpServerApplication`，再启动或重启 `RagentApplication`。Ragent 在启动时通过 `tools/list` 发现工具，并和「E-MALL 商城客服」意图树里的同名工具 ID 配对。
3. Agent 按工具注解弹出确认。确认后才签发与工具名、有效期和商城用户绑定的声明，写操作使用专用商城 API 并执行买家权限。读写路径都从签名声明取账号。
4. 从商城首页进入「客户服务 → 咨询 AI 客服」。先问「帮我找 200 元以内的商品」，再追问其中一款的规格和库存，最后问「我有哪些券可用，商品小计是 199 元」。也可以用订单编号继续查询发货状态。

## 验证方式

在 `ragent-server` 目录执行。

```powershell
./mvnw.cmd -pl bootstrap,mcp-server -am '-Dtest=McpHttpProtocolTest,AgentChatServiceImplTest,McpToolProxyTest,AgentToolCatalogTest' '-Dsurefire.failIfNoSpecifiedTests=false' package
```

## 原有订单与物流工具验证记录

- 首次实现通过 Ragent 和 MCP 构建以及 64 个定向测试。HTTP 集成测试覆盖工具发现、签名身份、过期或伪造声明、跨工具复用声明以及跨账号订单查询。
- 使用隔离的数据库实例和真实 `tools/list`、`tools/call` 验证了商城工具。只读 MySQL 账号可查本用户订单列表、详情和发货状态，另一商城账号查不到同一订单。
- 在 PostgreSQL 临时表上重复执行意图节点初始化，始终保留两项工具节点与管理员修改的启用状态。
- 移除 Bit 后重新打包并通过 37 个 MCP 测试。实际启动验证了通用工具、企业工具和启用后的 E-MALL 工具，商城订单及发货状态可通过只读 MySQL 账号查询。MCP 进程可独立于 PostgreSQL 启动。
- MyBatis 查询通过只读 MySQL 测试账号验证了订单列表和详情、商品明细、旧订单缺少状态的情况、发货状态以及跨账号隔离。
- 恢复 Executor 注册和回调后重新打包，37 个 MCP 测试通过，其中 HTTP 集成测试通过 `/mcp` 调用两个商城 Executor。
- 商城网页登录后由实际模型选工具的过程留待配置好本地运行环境后验证。
