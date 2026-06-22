# Bazi Workbench · 紫微斗数排盘工作台

一个 Web 排盘工作台：输入出生资料 → 服务端排盘 → 三栏工作台展示十二宫命盘、运势「大限 K 线」与可选的大模型流式解读，并支持**时辰反推 / 主题校准**。

命理立场遵循**倪海厦《天纪》体系**：四化以本命年干为准、固定不动；**不**使用飞星派的宫干自化、大限四化、来因宫等工具。

> 这是一个**透明加权的盘面强弱推演工具，不是命运预测**。运势 K 线与解读均为基于盘面事实的结构化推演，UI 已就此标注，请勿包装为「科学算命」。

## 技术栈

- **Next.js 15（App Router）** + React 19 + TypeScript
- **Tailwind CSS 3** —— 深色「数据终端 / HUD」主题；图表为零依赖手写 SVG（不引图表库）
- **Prisma 6 + PostgreSQL** —— 持久化命盘 / AI 会话 / 校准会话 / 接口日志
- **iztro**（紫微排盘核心）+ **lunar-javascript**（农历 / 八字四柱）
- **Vitest**（单测）+ **Playwright**（E2E 主流程回归）
- AI：**OpenAI 兼容**的多 provider 网关（当前接 DeepSeek、MiniMax M3）

## 快速开始

```bash
# 1) 装依赖
npm install

# 2) 配环境变量
cp .env.example .env.local        # 然后填真实值
#   - DATABASE_URL          指向可用的 Postgres
#   - 至少一个 *_API_KEY     否则前端模型下拉为空、解读不可用

# 3) 初始化数据库
npm run prisma:generate
npm run prisma:migrate

# 4) 启动
npm run dev                       # http://localhost:3000 → 自动跳 /workspace
```

`.env.local` 已被 `.gitignore` 忽略，**切勿提交任何密钥**；`.env.example` 只放占位符。

### 不想装本地 Postgres？

```bash
docker run -d --name bazi-pg -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=bazi -p 5432:5432 postgres:16
# .env.local: DATABASE_URL=postgresql://postgres:password@localhost:5432/bazi
```

## 常用脚本

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 本地开发服务器 |
| `npm run build` / `npm start` | 生产构建 / 启动 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest 单测 |
| `npm run test:e2e` | Playwright E2E（需 `DATABASE_URL` 可用） |
| `npm run prisma:migrate` | 应用数据库迁移 |

## 配置 AI provider

新增模型 = 在 `lib/ai/providers.ts` 的 `PROVIDER_DEFS` 加一项 + 配对应 `<PREFIX>_API_KEY`，无需改路由或前端。凭证只在服务端使用，前端仅经 `/api/ai/models` 拿到 `{id,label}`。

- 推理模型（如 MiniMax M3）的 `<think>` 段会吃 token，`*_MAX_TOKENS` 是 **per-provider** 的，别用一个全局小值压低，否则答案会被截断。`<think>` 段由流式过滤器安全剔除。

## 速率限制

写库 / 计费接口已加**内存级固定窗口限流**（`lib/api/rate-limit.ts`，key = 路由 + IP + clientId）：

| 路由 | 限额 |
| --- | --- |
| `POST /api/charts` | 10 次 / 分钟 |
| `POST /api/calibration/start` | 20 次 / 分钟 |
| `POST /api/ai/interpret` | 6 次 / 分钟（外部计费，故最紧） |

超限返回 `429` + `Retry-After`。**注意**：内存态、单实例有效；多实例 / serverless 部署需换共享存储（Redis 等）。

## 归属模型

没有账户系统：靠浏览器匿名 `clientId`（localStorage）。所有读取命盘的接口都按 `clientId` 校验归属。

## 更多

- **交接 / 架构细节**：`docs/HANDOVER.md`（改代码前必读「关键设计决策」一节）
- **设计规格**：`docs/superpowers/specs/`
- **实施计划**：`docs/superpowers/plans/`
