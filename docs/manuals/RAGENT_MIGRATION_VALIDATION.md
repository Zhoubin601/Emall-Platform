# E-MALL RAgent 升级与验收

## 版本

本次升级从 E-MALL 提交 `b77653c6952516e5a9b0ab7e73f3b71671274743` 开始。前端验收使用 React 版与 Vue 版进行对照。

## 后端与数据库

- `search_knowledge` 把按文档组织的证据、文档名、原文缺段与对应意图的作答规则交给主 Agent。Workflow 继续通过同一 `RetrievalEngine` 检索，由原有工作流合成答案并输出引用。
- 合入按子问题保留意图候选、LLM 与 Jev 分类、检索作用域、召回、文档名精排和证据格式。Agent 支持 LLM、阿里云、Jev 输入审核及 `none` 配置，审核在用户消息写入前执行。
- 合入技能常驻模式、ZenMux 上的 Claude 原生消息、Gemini 思考签名和 GPT 适配、回复完整性判断、历史工具结果补齐，以及用量、审核、记忆、检索阶段追踪。
- 保留 `mall_user_id`、商城 SSO、签名 MCP 身份、API 前缀、Agent 和 Workflow 两种配置。SiliconFlow 继续用作商城知识库嵌入模型。历史 `SILICONFLOR_API_KEY` 与新拼写 `SILICONFLOW_API_KEY` 都可用。快速档增加现有 DeepSeek 候选作为回退。
- PostgreSQL 的 `schema_pg.sql` 与 `init_data_pg.sql` 支持全新环境。引导模块启动执行 `261118` 提示词升级及现有商城账号和意图升级，新增 `261208` 确认型工具节点。提示词与意图树使用新版缓存键。MySQL Flyway V7 增加客服反馈幂等键。
- `261118` 更新旧版默认知识库声明，从内置人设移除匹配的旧转交规则。保留管理员已改的工具声明和自定义助手，仍沿用旧版「直接转交成品」措辞的自定义提示词需在后台核对。

## Vue 对照

Vue 版覆盖全部公开路由和 20 个管理后台子页面。Vue Router 使用可选参数同时匹配 `/chat` 与 `/chat/:sessionId`。管理后台覆盖仪表盘、知识库列表/文档/分块、图谱、意图树/列表/编辑、数据摄取、Trace 列表/详情、审计日志、设置、示例问题、术语映射、智能体/提示词、技能列表/编辑和用户。浏览器还对照了登录、业务变更、文档预览、404 和两种对话模式。

- 同一套 HTTP 数据与 SSE 帧用于桌面 `1440×900`、移动端 `390×844` 的对照。保存了 68 组 React/Vue 截图。覆盖正常回答、历史会话、Agent 流前拒绝、断流后继续提问、工具进度、确认并续跑，以及 Workflow Markdown 与来源面板。商城 SSO、返回商城和停止另用真实服务验收。
- Agent 欢迎页在 Vue 版中展示 E-MALL 订单与发货记录，在 React 版中展示企业知识库示例。Vue 标题栏有商城返回链接，移动端显示带无障碍名称的购物袋图标，两版顶栏高度均为 54px。打开原始帧和待确认卡所需的按钮仍在原来流程中。
- Workflow 来源面板桌面宽 380px，较窄视口受 70vw 约束，因此在 390px 下可以触达关闭按钮。React 参考版保留固定 380px 的内层。可对比 `react-mobile-workflow-sources.png` 与 `vue-mobile-workflow-sources.png`。
- Vue 设置页显示后端已返回的推理强度与技能常驻状态，React 当前设置页未展示这两项。移动端智能体卡片和确认/续跑截图仍有组件间距与文字呈现的小差异。页面对照为已记录状态的截图与核心操作检查，未达到像素级完全一致，也未覆盖后台各页面所有编辑操作。
- 图谱页测试的是本地 `rag.graph.type=none` 时两端一致的未启用状态。启用 LightRAG 后的图数据未联调。

复现时启动 E-MALL RAgent 后端及 Vue 前端，另行启动 React 参考前端。在仓库根目录运行 `node scripts/check-ragent-parity.mjs`。脚本默认连 Vue `5175`、React `5176` 和 RAgent `9090`，生成 `output/ragent-parity/pages.json` 与截图。路径、视口及登录环境变量见脚本。浏览器测试的知识库明细、来源、技能和追踪记录使用固定测试数据，避免两次读取发生数据漂移。

## 商城 MCP

完整的 Bit → E-MALL 能力与接口映射见 [商城 MCP 工具手册](EMALL_MCP_TOOLS.md)。

- 查询沿用 Executor + Mapper 和独立 SELECT-only MySQL 账号，保留五个原有工具 ID。真实 `tools/list` 返回五个查询和四个写工具。商品搜索显示匹配总款数及省略量，精确 SKU 返回活动价或常规价以及件数，订单商品明细也以件为单位。物流使用订单状态，并说明数据边界。
- 四个写工具分别创建待付款订单、取消待付款订单、提交退款审核和提交客服反馈。工具确认为默认规则，业务调用进入商城后端，按签名账号限制归属，再执行商城状态、库存、领券和事务校验。直接调用验证了创建与反馈重放只产生一笔订单或一条反馈。
- 购物车只有浏览器状态。地址簿有 CRUD，订单无地址快照，无法修改某笔订单的收货地址。退款申请和查询使用商城订单状态，缺少独立售后单、换货记录及退款资金回执。支付入口目前直接更新状态，缺少支付渠道验签与实际资金回执。普通客服反馈已接入，商城缺少 Bit 工单优先级和 SLA。配送缺少运单号、承运商和轨迹。

## 验证结果

| 项目 | 结果 |
| --- | --- |
| RAgent 定向 Maven | framework、infra-ai、rag、agent、mcp-server 合计 1,050 项，1,042 通过，8 项跳过。全量默认测试初次启动时 Redis 未运行，包含额外的真实服务样例。一次并行回放在断言工具完成顺序时失败，已按并行协议校验工具与参数。 |
| 商城 Maven | `verify` 62 项通过，包括 Testcontainers 的 MySQL 与 Redis 订单集成测试。 |
| Vue | 类型检查和生产构建成功。Vitest 27 项通过。现有 Playwright `ragent-chromium` 4 项通过。生产构建仍提示图谱和表格预览有大分块。 |
| 双库 | 隔离 PostgreSQL 上空库全量初始化和旧库升级均成功。两种库各运行增量脚本两遍，共九个商城工具节点。保留了禁用并改名的订单节点、已有 `mall_user_id` 以及追加的人设。商城 MySQL Flyway V7 执行成功。 |
| SSO | 两个独立买家经商城签发与 RAgent 兑换成功，重放票据被拒。桌面与移动端均用真实商城登录页完成跳转并返回商城。 |
| Agent 真实工具 | DeepSeek 按 200 元预算找商品，返回 7 款中的一款。查询商品 ID 10、SKU 11 得 ¥29.00 和实际库存，按 39 元小计查到满 30 减 5 的测试券。本人订单→指定订单发货状态链路通过。 |
| MCP 权限 | 缺失、伪造、过期或绑定另一工具的签名均被拒绝。买家 B 即使在模型参数里传入买家 A 的 ID，也无法查看 A 的订单和优惠券或取消 A 的订单。 |
| 确认、停止与恢复 | 真实 Agent 在确认前订单保持待付款。待确认卡可从历史回读，确认后通过商城服务变为已取消，重复确认被拒。Agent 与 Workflow 分别在产生部分答案后调用停止接口，收到 `cancel/done`，回读为 `INTERRUPTED`。 |
| 输入审核和知识库 | 真实审核对测试请求在 SSE 建立前返回 200 JSON 拒绝。两个数据库各导入 7 篇 FAQ、14 个分块。两种模式真实答出满 99 元包邮、不满运费 10 元。Agent 工具返回带 `<retrieval>` 和 `<doc_name>` 的证据，Workflow 输出行内引用。 |
| 模型与追踪 | 使用 DeepSeek 与 SiliconFlow 实跑，技能常驻开关用启动配置启用、设置接口核对并有单测。独立回环 OTLP 收集器实际收到 `input_guard`、`search_knowledge`、检索阶段计数及输入/输出 Token 字段。 |
| 供应商边界 | 本机无百炼、ZenMux 和阿里云审核的实网凭据。运行中百炼精排已验证自动降级到 noop。Claude、Gemini、GPT、Jev 与阿里云审核通过回放、协议或配置测试。真实 Langfuse 服务及其界面未连接。 |

## 启动

按 [仓库 README](../../README.md) 配置商城和 RAgent，使用 [Windows 启动脚本](../../scripts/start-ragent.ps1)。启动 Agent 模式时设置商城后端与 MCP 的共享签名配置，先启用商城库 Flyway，再启动 MCP 和 RAgent。Workflow 用 `-Engine workflow`。对话接口为 `/api/ragent/agent/v1/chat` 和 `/api/ragent/rag/v3/chat`。

```powershell
./ragent-server/mvnw.cmd -f ragent-server/pom.xml -pl bootstrap,mcp-server -am '-Dtest=**/*Test,!**/*LiveTest,!**/*SmokeTest' '-Dsurefire.failIfNoSpecifiedTests=false' package
mvn -f mall-backend/pom.xml verify
npm --prefix ragent-frontend run typecheck
npm --prefix ragent-frontend test
npm --prefix ragent-frontend run build
```
