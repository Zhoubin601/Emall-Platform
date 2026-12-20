# E-MALL 全栈电商平台

E-MALL 是一个 B2C 电商项目，包含 Vue 买家商城、Vue 运营后台和 Spring Boot 业务服务，覆盖商品浏览、购物车、下单、订单履约与退款审核。仓库也包含 Ragent，用于体验知识库问答和多轮 Agent 对话。

| 目录 | 用途 |
| --- | --- |
| `emall-client/` | 买家商城 |
| `emall-admin/` | 运营后台 |
| `mall-backend/` | 商城后端和 MySQL、Redis 部署配置 |
| `ragent-frontend/` | Vue 版 Ragent 聊天页和管理后台 |
| `ragent-server/` | Ragent 后端和中间件部署配置 |

## 启动前准备

- Docker Desktop，确保 Docker Compose 可用。
- Node.js 22.12 或更高版本。
- Ragent 后端启动示例使用 JDK 21 和 IntelliJ IDEA。

以下命令均在 Windows PowerShell 中从仓库根目录执行。

## 启动 E-MALL

先打开 Docker Desktop，再运行一键脚本。

```powershell
.\scripts\start-all.bat
```

脚本会准备 `mall-backend/.env`、启动 MySQL、Redis 和 Spring Boot 后端，再启动两个 Vue 前端。首次建库时 Flyway 会导入演示数据。

| 入口 | 地址 | 本地演示账号 |
| --- | --- | --- |
| 买家商城 | [http://localhost:5173](http://localhost:5173) | `buyer` / `123456` |
| 运营后台 | [http://localhost:5174](http://localhost:5174) | `admin` / `123456` |
| 商城 API | `http://localhost:8080/api` | |

## 启动 Ragent

### 1. 配置环境变量

首次启动时，从根目录的 [`.env.example`](.env.example) 复制一份 `.env`。

```powershell
Copy-Item .env.example .env
```

修改根目录 `.env` 中的 PostgreSQL、Redis 和 RustFS 凭据。商城默认用 DeepSeek 处理 Agent 对话，SiliconFlow 生成知识库向量，可配置百炼参与检索精排和模型路由。

```dotenv
SILICONFLOW_API_KEY=替换为你的 SiliconFlow 密钥
BAILIAN_API_KEY=替换为你的百炼密钥
DEEPSEEK_API_KEY=替换为你的DeepSeek密钥
```

### 2. 启动中间件

```powershell
docker compose --env-file .env -f ragent-server/compose.yaml up -d --wait
docker compose --env-file .env -f ragent-server/compose.yaml ps
```

这会启动 PostgreSQL + pgvector、Redis、RustFS 和 RocketMQ。新 PostgreSQL 数据卷首次启动会创建 `ragent` 数据库、建表并导入种子数据。

### 3. 启动 Java 后端

在 IntelliJ IDEA 的 Maven 面板添加 [`ragent-server/pom.xml`](ragent-server/pom.xml)。在以下两个启动类的运行配置中，通过「环境变量」选择仓库根目录的 `.env`。先运行 MCP 服务，再运行 Ragent。

| 启动类 | IDEA 模块 | 端口 |
| --- | --- | --- |
| `com.zhoubibi.ai.ragent.mcp.McpServerApplication` | `mcp-server` | `9099` |
| `com.zhoubibi.ai.ragent.RagentApplication` | `bootstrap` | `9090` |

Ragent API 的路径前缀为 `/api/ragent`。Ragent 使用宿主机 `6380` 端口的 Redis，可以和 E-MALL 的 Redis 同时运行。启动时会增量升级已有 PostgreSQL 数据库，补齐商城工具节点、账号关联字段和默认知识库提示词。已有库需包含 RAgent 导入基线的表结构。

### 4. 启动 Ragent 前端

Windows 可以从仓库根目录打包并启动 MCP、RAgent 和 Vue。使用 `-Engine workflow` 切换到 Workflow，使用 `-SkipMiddleware` 连接已经运行的中间件。

```powershell
./ragent-server/mvnw.cmd -f ragent-server/pom.xml -pl bootstrap,mcp-server -am '-DskipTests' package
./scripts/start-ragent.ps1 -Engine agent
```

单独启动 Vue 时执行以下命令。

```powershell
npm.cmd --prefix ragent-frontend ci
npm.cmd --prefix ragent-frontend run dev
```

打开 [http://127.0.0.1:5175/chat](http://127.0.0.1:5175/chat)，首次初始化的演示账号为 `admin` / `admin`。`5175` 留给 Ragent，E-MALL 买家商城使用 `5173`。

### 5. 开启商城 AI 客服单点登录

在仓库根目录 `.env` 和 `mall-backend/.env` 中设置相同的 `RAGENT_SSO_SECRET`。两个后端重新启动后，从买家商城首页的「客户服务 → 咨询 AI 客服」进入。Ragent 后端默认通过 `http://localhost:8080` 访问商城后端，可在根目录 `.env` 中用 `MALL_SSO_BASE_URL` 指定其他地址。

商城客服通过 MCP 查询订单、发货状态、商品、SKU、个人优惠券和脱敏地址，并可试算订单金额。启用时将根目录和 `mall-backend/.env` 的 `EMALL_MCP_SECRET` 设为同一个至少 32 字节的随机密钥，按工具手册配置只读 MySQL 账号，重建商城后端并确认 Flyway V8 已执行。创建待付款订单、取消订单、申请退款审核和提交客服反馈会在 Agent 中要求确认，并交给商城后端执行。下单后点击「前往付款」在商城自行付款。工具配置见 [E-MALL MCP 工具](docs/manuals/EMALL_MCP_TOOLS.md)。

本地跨站跳转沿用当前浏览器的主机名，商城和 Ragent 分别使用 `5173` 和 `5175`。部署到自定义端口或不同域名时，在 `emall-client/.env` 中设置 `VITE_RAGENT_ORIGIN`，在 `ragent-frontend/.env` 中设置 `VITE_MALL_ORIGIN`，然后重新构建各自的前端。填写浏览器可访问的完整来源，例如 `https://agent.example.com`。

### 6. 导入商城客服知识库

在 Ragent 管理后台创建「E-MALL 商城客服」知识库，将 [商城 FAQ](ragent-server/resources/docs/knowledge/biz/emall/) 下的 7 篇 Markdown 文档上传，处理模式选「直接分块」。分块成功后，可在商城 AI 客服中试问「满多少免运费」「已发货怎么申请售后」和「换设备后购物车怎么没了」。

也可以在仓库根目录运行以下脚本批量导入。执行前将 Ragent 管理员令牌设置为 `RAGENT_ADMIN_TOKEN`，或设置 `RAGENT_ADMIN_USERNAME` 和 `RAGENT_ADMIN_PASSWORD`。

```powershell
node scripts/import-emall-knowledge.mjs
```

脚本默认连接 `http://127.0.0.1:9090/api/ragent`，可用 `RAGENT_API_BASE_URL` 指定其他地址。有现成的商城知识库时，可以通过 `RAGENT_EMALL_KB_ID` 指向该知识库。再次执行会复用同名文档，并检查分块状态和数量。

## 文档与来源

- [操作手册](docs/manuals/) · [架构实践总结](docs/PROJECT_PRACTICE_SUMMARY.md) · [测试说明](docs/TESTING.md)
- E-MALL 代码采用 [MIT](LICENSE)。Ragent 代码适用 [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)。
