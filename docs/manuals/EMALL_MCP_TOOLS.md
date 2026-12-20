# E-MALL 商城客服 MCP 工具

现有 `McpServerApplication` 通过同一个 `/mcp` 提供七个 E-MALL 只读工具和四个需要 Agent 确认的写工具。

| 工具 | 参数 | 返回 |
| --- | --- | --- |
| `emall_query_order` | 可选 `orderSn`。省略时可传 `month`（YYYY-MM）、`scope=refund` 或 `scope=pending_payment`、`limit`（默认 5，最多 20） | 当前商城账号的订单编号、状态、金额、下单时间与已记录的商品明细 |
| `emall_query_logistics` | 必填 `orderSn` | 当前商城账号的订单发货状态 |
| `emall_search_products` | 可选 `keyword`、`categoryId`、`maxPrice`、`limit`（默认 5，最多 20） | 匹配的上架商品、规格起价、是否有货和商品页链接。匹配规格有货的商品优先。 |
| `emall_query_sku` | 必填 `productId`，可选 `skuId` 或 `specName` | 最多 20 个匹配规格的当前价格、活动价和可售库存。 |
| `emall_query_my_coupons` | 可选 `subtotal`（用券前商品小计，不含运费）、`limit`（默认 10，最多 20） | 当前账号已领、未用且有效的优惠券。传入小计时按满减门槛筛选，预计应付最低、到期最早的券优先，同时返回领券记录 ID。 |
| `emall_query_addresses` | 无 | 只返回本人的地址 ID、脱敏姓名和手机、省市区及默认标记。无地址时提供新增地址链接。 |
| `emall_preview_order` | 必填 `items`（`skuId`、`productCount`），可选 `addressId`、`userCouponId` | 省略地址时选唯一默认或唯一地址。省略优惠券时选应付最低的可用券，同价优先早到期，传 0 禁用。返回明细、金额及有效期 5 分钟的 `previewId`。 |
| `emall_create_order` | 仅 `previewId` | 确认后检查本人试算，创建待付款订单并返回商城付款链接。同一凭证重试返回已建订单。 |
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
| `create_order` | 创建待付款订单 | `OrderService.createOrder` | 普通结算页与 AI 客服共用计价和下单逻辑，订单保存收货地址快照 |
| `cancel_order` | 买家取消自己的待付款订单 | `OrderService.changeStatus` | `emall_cancel_order`，沿用库存和券的回补事务 |
| `change_address` | 修改订单收货地址 | 地址簿 `/api/address`，V8 起订单有地址快照 | 暂不支持修改已提交订单的收货地址 |
| `apply_after_sale`、`query_after_sale` | 申请退款与查询退款状态 | `OrderService.changeStatus`、订单状态 5/6 | `emall_request_refund`、`emall_query_order` 的退款筛选。缺少售后单号、原因、换货或退货记录 |
| `pay_order` | 商城前台支付 | 现有按钮直接更新订单状态 | 缺少支付渠道验签、交易回执、金额核销与退款资金回执，Agent 引导到商城订单页 |
| `submit_ticket` | 提交客服反馈 | `/api/interaction/feedback/submit` | `emall_submit_feedback`，复用商城反馈流程。缺少 Bit 工单优先级和 SLA 数据 |

## 从试算到下单

1. 在 Agent 模式从商城登录。先查商品和 SKU，再查本人地址、可用券，规格或地址不明确时先请买家选择。
2. 通过 `emall_preview_order` 试算。商品小计满 99 元包邮，否则运费 10 元。门槛按用券前商品小计判断，运费不计入。试算保存在 Redis，期间不会扣库存或用券。
3. 仅当买家要求购买时，用 `previewId` 请求创建订单。旧版直接传 `items` 的 MCP 下单参数已停用。商城普通结算继续用 `/api/order/create`，新增 `addressId`。
4. Agent 从商城内部 `confirm-summary` 读取核实后的明细。用户确认时，按当前会话和消息取回待确认调用，用签名校验商城账号、工具名、调用 ID 和参数。核实失败时只能关闭卡片。
5. 商城重算金额、校验库存和地址。条件变化或凭证过期时，重新试算并再次确认。成功时通过 `/orders?orderSn=...` 定位订单，用户自行付款。回执丢失时按本人试算 ID 或单号只读回查。
6. 取消前按 `pending_payment` 找到本人待付款订单。多个候选先让买家选择。确认取消后在同一事务中更新状态、恢复 SKU 库存并处理优惠券。已付款或已发货的订单需另行申请退款审核。

## 代码分层

- MCP Server 通过 `/mcp` 注册 Executor。商品、SKU、订单、发货状态和个人券通过只读 MyBatis Mapper 查询。
- 地址和试算通过商城内部 API 读取，四项写操作由商城后端执行。内部接口校验 `X-Emall-Mcp-Assertion`，从签名读取商城用户 ID。
- Agent 在展示订单卡片前直接调用 `POST /api/internal/ragent-mcp/confirm-summary`。该请求使用独立的 `emall_confirm_summary` 声明，不注册为模型工具。Agent 和 MCP 服务都须能访问 `EMALL_MCP_API_BASE_URL`。
- V8 添加可空收件人快照及 `(user_id, mcp_preview_id)` 唯一索引，历史订单无需补录。完整地址不返回模型，订单通用 JSON 也不包含这些字段。

## 原有订单与物流工具的修改记录

1. 注册商城订单和发货状态工具，沿用现有的工具发现和调用协议。
2. 在 `config.emall` 配置独立的只读 MySQL 连接池。订单列表、详情、商品明细都以商城用户 ID 限定归属。订单不存在或不属于当前商城账号时返回同一提示。
3. 复用 Ragent 登录拦截器已查询的 `t_user.mall_user_id`。Agent 在调用商城工具前，用该值签发 60 秒有效且与工具名绑定的身份声明，经 MCP `_meta` 发出。MCP Server 先验证签名、有效期和工具名，再查询商城数据。模型参数只有订单编号和条数。
4. 随 Ragent 启动升级初始化「E-MALL 商城客服」的两个 MCP 叶子节点。SQL 可重复执行，并保留管理员已有的同名配置。意图树缓存键升级后，Ragent 会从数据库加载新增节点。
5. 移除 Bit 演示业务的 Executor、数据库访问代码、种子 SQL 和专用测试。从 MCP 模块依赖和开发环境初始化中移除 Bit 数据源。
6. 保留商城 Executor 的工具注册和回调。将查询迁移至 MyBatis Mapper，并将订单和商品 Mapper 绑定商城 MySQL 的 `SqlSessionFactory`。

## 本地启用

1. 按主 README 配好商城单点登录。在仓库根目录 `.env` 设置下列值，并让 Ragent 和 MCP 两个运行配置都加载该文件。商城后端的 `.env` 同样需要配置 `EMALL_MCP_SECRET`，其 Flyway 会执行到 V8。MySQL URL 使用商城 MySQL 在 **MCP 进程所在环境**可访问的地址和数据库名。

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

2. 先重建并启动商城后端，确认 Flyway V8 成功。再启动或重启 `McpServerApplication`，再启动或重启 `RagentApplication`。Ragent 在启动时通过 `tools/list` 发现工具，并和「E-MALL 商城客服」意图树里的同名工具 ID 配对。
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
- 使用隔离测试账号执行浏览器验收。在客服要求购买指定规格，检查试算、脱敏地址和应付金额。先点「放弃操作」并确认没有新增订单。再次发起购买，刷新确认卡片后下单，点击「前往付款」核对订单号。在聊天中取消该笔待付款订单，核对库存和优惠券恢复情况。
