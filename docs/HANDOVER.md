# Bazi Workbench 交接文档

> 最后更新：2026-06-22 · 分支 `bazi-workbench-implementation`（新增校准环节 Phase 1–3）

## 1. 这是什么

一个**紫微斗数排盘工作台**（Web 应用）：用户输入出生资料 → 服务端排盘 → 三栏工作台展示十二宫命盘 → 可选大模型流式解读。命理立场遵循**倪海厦《天纪》体系**（四化以本命年干为准、固定不动；不使用飞星派的宫干自化／大限四化／来因宫）。

设计/计划原始文档：
- 设计规格：`docs/superpowers/specs/2026-06-04-bazi-workbench-design.md`
- 实施计划（含分任务勾选）：`docs/superpowers/plans/2026-06-04-bazi-workbench.md`

## 2. 技术栈

- **Next.js 15（App Router）** + React 19 + TypeScript
- **Tailwind CSS 3**
- **Prisma 6 + PostgreSQL**（持久化命盘、AI 会话、API 日志）
- **iztro**（排盘核心，项目不自己造排盘轮子）+ **lunar-javascript**（农历）
- **Vitest**（单测）/ Playwright（计划中，尚未落地）
- AI：**OpenAI 兼容**的多 provider 网关（当前接入 DeepSeek、MiniMax M3）

## 3. 目录结构（关键部分）

```
app/
  page.tsx                 # / → 重定向到 /workspace
  workspace/page.tsx       # 主工作台
  charts/[id]/page.tsx     # 加载已存命盘
  api/
    health/route.ts        # 探活（含 DB SELECT 1）
    charts/                # POST 起盘+存库 / recent 列表 / [id] 详情（按 clientId 归属校验）
    ai/
      models/route.ts      # GET 可用模型（仅 {id,label}，不含凭证）
      interpret/route.ts   # POST 流式解读 + 落 AiSession/AiMessage
      sessions/route.ts    # GET 某命盘的解读历史
components/
  chart/ChartBoard.tsx     # 十二宫盘面（★按地支定位，见 §6）
  chart/PalaceTile.tsx
  inspector/InspectorPanel.tsx
  inspector/AiPanel.tsx    # AI 解读面板（模型下拉/流式/历史回显）
  workbench/               # BirthProfileForm / ChartWorkspace / RecentCharts
lib/
  ziwei/
    algorithm.ts           # generateChart()：调 iztro 组盘 + 填 patterns/timeSource
    patterns.ts            # detectPatterns()：格局识别（被 algorithm 调用）
    types.ts               # 全部领域类型（Pattern 等单一来源在此）
    constants.ts           # 仅保留 STEMS / BRANCHES
  ai/
    providers.ts           # provider 注册表（env 驱动，凭证仅服务端）
    prompt.ts              # buildInterpretationPrompt()：盘面 → 受约束 prompt
    stream.ts              # OpenAI 兼容 SSE 流式 + createThinkFilter()
  charts/summary.ts        # buildChartSummary()
  validation/birth.ts      # zod 校验出生输入
  db/prisma.ts             # Prisma 单例
  api/logging.ts           # writeApiLog()
  client-id.ts             # 浏览器匿名 clientId（localStorage）
prisma/schema.prisma       # ChartRecord / AiSession / AiMessage / ApiLog
tests/unit/                # vitest 用例
```

## 4. 本地运行

```bash
# 1) 装依赖
npm install

# 2) 配环境变量
cp .env.example .env.local         # 然后填入真实值
#   - DATABASE_URL 指向可用的 Postgres
#   - 至少配一个 AI provider 的 *_API_KEY（否则前端模型下拉为空、解读不可用）

# 3) 初始化数据库
npm run prisma:generate
npm run prisma:migrate

# 4) 启动
npm run dev        # http://localhost:3000

# 其它
npm run typecheck  # tsc --noEmit
npm run test       # vitest
npm run build      # 生产构建
```

> `.env.local` 已被 `.gitignore` 忽略，**切勿提交任何密钥**。`.env.example` 只放占位符。

## 5. 当前状态

### ✅ 已完成并验证
- 起盘 / 存库 / 最近列表 / 详情（计划 Task 1–5）
- 三栏工作台 UI、十二宫盘面、宫位 inspector
- **AI 双模型流式解读**（计划 Task 6–7）：provider 注册、受约束 prompt、SSE 流式、推理模型 `<think>` 过滤、按会话落库
- 单测 39 个全绿；`tsc --noEmit`、`npm run build` 均通过
- **Playwright E2E 主流程回归**（`npm run test:e2e`）：`playwright.config.ts` + `tests/e2e/workspace.spec.ts` 覆盖「起盘→盘面→宫位详情→校准入口」及「时辰不详→引导时辰校准」两条路径；`tests/e2e/global-setup.ts` 预热 dev 路由编译避免首跑超时。**不**触发真实 AI 调用（外部/计费/不稳定，仅断言面板渲染）。需 `DATABASE_URL` 可用（POST /api/charts 写库）
- AI 网关已**对接真实 API 实测**：DeepSeek 与 MiniMax M3 均能产出引用真实盘面、无幻觉的解读
- **校准环节（Calibration）Phase 1–2**（设计见 `docs/superpowers/specs/2026-06-19-calibration-design.md`）：
  - Phase 1：八字引擎 `lib/bazi/engine.ts`（lunar-javascript 四柱/大运/流年）+ 探针生成 `lib/calibration/probes.ts`，纯函数 + 单测
  - Phase 2：时辰反推闭环——`lib/calibration/{scoring,rectify,service}.ts`、四个 `/api/calibration/*` 路由、`CalibrationPanel`/`ProbeQuestion`/`RectifyResult` 组件、Prisma 三张表（`CalibrationSession`/`CalibrationProbe`/`CalibrationAnswer`）+ migration
  - **已接入工作台**：`ChartWorkspace` 右栏在有命盘时渲染 `CalibrationPanel`；`unknownTime` 盘默认引导时辰校准，已知时辰盘可选主题校准；采用某时辰经 `onAdopted` 新建命盘并切换
  - Phase 3：emphasis 确认主题已**真正注入解读**——`/api/calibration/answer` 把 `confirmedThemes` 存进 `CalibrationSession.resultJson`，`/api/ai/interpret` 取该命盘最近一次已答 emphasis 会话的主题，经 `buildInterpretationPrompt(...，confirmedThemes)` 注入「已确认侧重主题」段落（带"严禁据此编造"护栏）。属**用户主动校准后才生效的 opt-in 软侧重**，未校准则无此段。

### ⚠️ 已实现但未端到端验证
- `/api/ai/interpret` 的**落库环节**（`AiSession`/`AiMessage`）：本机未起 Postgres，仅 typecheck 通过；接上 `DATABASE_URL` 后需手测一遍。
- `AiPanel` 的历史回显（切盘时拉 `/api/ai/sessions` 显示上次解读）同上，未在浏览器实测。

### ❌ 尚未做（计划 Task 8 及其它）
- 校准 Phase 4 打磨：历史回显、置信可视化、八字探针 v2 规则。
- 项目 README
- 真太阳时校正（相关类型本轮已**移除**，见 §6；若要做需重新引入并接通经度→时辰）
- 用户账户 / 支付 / 管理后台 / 营销页（spec 明确不在首发范围）

## 6. 关键设计决策（改代码前必读）

1. **排盘委托 iztro**：`algorithm.ts` 不手写排盘。`iztro` 返回的 `palaces` 顺序是地支 **寅→丑**（非子→亥，也非命宫起头）。
2. **盘面按地支定位**：`ChartBoard.tsx` 用 `branchPosition[palace.branch]` 把每宫放到固定格子（寅在左下…），**不要**改回按数组下标渲染——那会让整盘旋转错位（这是本轮修复的 P0 bug）。`generate-chart.test.ts` 有"十二地支恰好各一次"的回归测试守护此前提。
3. **倪海厦立场**：飞星派工具（宫干自化、大限四化、来因宫、流年四化叠加）**有意不实现**。相关空壳类型/字段本轮已清理。新增功能请勿擅自引入飞星派逻辑。
4. **类型单一来源**：`Pattern` / `PatternCondition` 等只在 `lib/ziwei/types.ts` 定义，`patterns.ts` re-export。
5. **AI provider 抽象**：新增模型 = 在 `lib/ai/providers.ts` 的 `PROVIDER_DEFS` 加一项 + 配 `<PREFIX>_API_KEY`，无需改路由/前端。凭证只在服务端用，前端只经 `/api/ai/models` 拿 `{id,label}`。
6. **推理模型 token 预算**：MiniMax M3 会把数千 token 花在 `<think>` 推理上。`maxTokens` 是 **per-provider** 的（M3 默认 6000），不要用一个全局小值压低，否则答案会被截断成空白。`<think>` 段由 `createThinkFilter()` 流式安全剔除（支持标签跨 chunk 切断）。
7. **匿名归属**：没有账户系统，靠浏览器 `clientId`（localStorage）。所有读取命盘的接口都按 `clientId` 校验归属。

## 7. 数据模型（`prisma/schema.prisma`）

- `ChartRecord` — 一张命盘：出生资料 + `chartJson`（完整 `ZiweiChart`）+ `summaryJson`
- `AiSession` — 一次解读会话：关联命盘，记录 `model`（provider id）、`topic`、`status`
- `AiMessage` — 会话内消息：`role` / `content` / `tokenUsage`
- `ApiLog` — 接口日志（路由/状态码/耗时/错误摘要）

## 8. 测试

`tests/unit/`：
- `generate-chart.test.ts` — 盘面完整性 + 地支覆盖（盘面定位前提）+ patterns/timeSource
- `birth-validation.test.ts` — 出生输入校验
- `chart-summary.test.ts` — 摘要抽取
- `ai-prompt.test.ts` — prompt 构造 + SSE 解析 + `<think>` 过滤（含跨 chunk）
- `ai-providers.test.ts` — provider 注册表（仅列已配 key 的、env override、未配置抛错）

跑：`npm run test`。

## 9. 安全与运维提醒

- **密钥**：曾在协作过程中明文传递的 DeepSeek / MiniMax key 建议轮换。生产环境用平台 secret 注入，勿落仓库。
- **无限建盘**：`POST /api/charts` 目前对 `clientId` 无限流，任何人可无上限写库 → 上线前建议加速率限制。
- `recent` 接口取了 `summaryJson` 但前端 `RecentChartRow` 类型未用 → 可清理以省传输（见复审遗留小项）。

## 10. 建议的下一步优先级

1. 接上真实 Postgres，手测 `/api/ai/interpret` 落库 + `AiPanel` 历史回显 + **校准全链路（start→answer→adopt，含 emphasis 主题注入解读）**。
2. 补 README + Playwright E2E（计划 Task 8），把"起盘→解读"主流程纳入回归。
3. `POST /api/charts` 加限流。
4. （可选）出生表单完善：时辰用"子/丑/寅…"下拉、采集 province；若要真太阳时，重新引入经度→时辰校正。
