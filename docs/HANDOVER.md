# Bazi Workbench 交接文档

> 最后更新：2026-06-22 · 分支 `bazi-workbench-implementation`
> 收尾批（2026-06-22）：prompt 补时辰、写/计费接口限流、README、recent 接口瘦身、AiPanel/校准历史回显 E2E、出生表单（时辰下拉+省份+真太阳时校正）、校准探针 v2（四化+天马）。校准环节 Phase 1–4 全部完成。

## 1. 这是什么

一个**紫微斗数排盘工作台**（Web 应用）：用户输入出生资料 → 服务端排盘 → 三栏工作台展示十二宫命盘 → 可选大模型流式解读。命理立场遵循**倪海厦《天纪》体系**（四化以本命年干为准、固定不动；不使用飞星派的宫干自化／大限四化／来因宫）。

设计/计划原始文档：
- 设计规格：`docs/superpowers/specs/2026-06-04-bazi-workbench-design.md`
- 实施计划（含分任务勾选）：`docs/superpowers/plans/2026-06-04-bazi-workbench.md`

## 2. 技术栈

- **Next.js 15（App Router）** + React 19 + TypeScript
- **Tailwind CSS 3** —— 「数据终端 / 科技感」深色主题（见 §11）；图表为零依赖手写 SVG，不引图表库
- **Prisma 6 + PostgreSQL**（持久化命盘、AI 会话、API 日志）
- **iztro**（排盘核心，项目不自己造排盘轮子）+ **lunar-javascript**（农历）
- **Vitest**（单测，63 例）/ **Playwright**（E2E 主流程回归，`npm run test:e2e`）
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
      interpret/route.ts   # POST 流式解读 + 落 AiSession/AiMessage（限流 6/分）
      sessions/route.ts    # GET 某命盘的解读历史
    calibration/           # start（限流 20/分）/ answer / adopt / [chartRecordId] 历史
components/
  chart/ChartBoard.tsx     # 十二宫盘面（★按地支定位，见 §6）
  chart/PalaceTile.tsx
  chart/FortuneChart.tsx   # 运势「大限K线」手写 SVG 蜡烛图（借鉴人生K线，见 §12）
  inspector/InspectorPanel.tsx
  inspector/AiPanel.tsx    # AI 解读面板（模型下拉/流式/历史回显）
  calibration/             # CalibrationPanel / ProbeQuestion / RectifyResult
  ui/icons.tsx             # HUD 线性图标集（面板标题/指标用）
  workbench/               # BirthProfileForm / ChartWorkspace / RecentCharts
lib/
  charts/fortune.ts        # buildFortuneSeries()：大限→运势指数 OHLC（纯函数，可单测）
  ziwei/
    algorithm.ts           # generateChart()：调 iztro 组盘 + 填 patterns/timeSource（含真太阳时校正）
    solar-time.ts          # correctTrueSolarHour()：经度时差+均时差 → 真太阳时时辰（纯函数）
    patterns.ts            # detectPatterns()：格局识别（被 algorithm 调用）
    types.ts               # 全部领域类型（Pattern / SolarTimeCorrection 等单一来源在此）
    constants.ts           # 仅保留 STEMS / BRANCHES
  bazi/engine.ts           # buildBaziChart()：四柱/大运（仅校准用，时辰无关项）
  calibration/             # probes（探针v2）/ scoring / rectify / service（均纯函数）
  ai/
    providers.ts           # provider 注册表（env 驱动，凭证仅服务端）
    prompt.ts              # buildInterpretationPrompt()：盘面 → 受约束 prompt
    stream.ts              # OpenAI 兼容 SSE 流式 + createThinkFilter()
  charts/summary.ts        # buildChartSummary()
  validation/birth.ts      # zod 校验出生输入
  db/prisma.ts             # Prisma 单例
  api/logging.ts           # writeApiLog()
  api/rate-limit.ts        # checkRateLimit()：内存固定窗口限流（路由+IP+clientId）
  client-id.ts             # 浏览器匿名 clientId（localStorage）
prisma/schema.prisma       # ChartRecord / AiSession / AiMessage / ApiLog
                           #   + CalibrationSession / CalibrationProbe / CalibrationAnswer
tests/unit/                # vitest 用例（63 例）
tests/e2e/                 # Playwright（4 例：workspace / ai-history / calibration-history）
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
- 起盘 / 存库 / 最近列表 / 详情（计划 Task 1–5）。`/api/charts/recent` 只取前端 `RecentChartRow` 用到的字段（不再随列表传 `summaryJson`）。
- **「科技感」工作台 UI 重做**（见 §11）：两栏布局（左侧栏排盘+档案、主区盘面+K线+结果），**结果不再置于最右栏**；十二宫盘面、宫位 inspector、HUD 图标集
- **运势「大限K线」图表**（见 §12）：`lib/charts/fortune.ts` + `components/chart/FortuneChart.tsx`，借鉴人生K线（curionox/lifekline）
- **AI 双模型流式解读**（计划 Task 6–7）：provider 注册、受约束 prompt、SSE 流式、推理模型 `<think>` 过滤、按会话落库。prompt 已含出生时辰（已知时辰盘）。
- **真太阳时校正**（2026-06-22，方法学经用户确认：完整真太阳时含均时差 + 自动覆盖所选时辰）：`lib/ziwei/solar-time.ts`（纯函数，经度时差+均时差）→ `generateChart` 在「有经度且时辰已知」时用 `correctedHour`（跨午夜则偏移日期）排盘，`timeSource='truesolar'`，`solarTimeCorrection` 挂到 `ZiweiChart`；prompt/盘面中宫/表单三处如实标注。无经度或时辰不详的盘行为不变。**粒度限制**：表单仅到时辰（2 小时一格），校正以时辰中心为代表时刻，边界附近会损失精度——已在代码/UI 诚实标注；要更准需采集精确到分钟的钟表时间。
- **出生表单完善**：时辰改下拉（子/丑/寅…含时段，值仍为地支序号）、新增省份字段（经 `ChartWorkspace` 透传）。
- **写/计费接口限流**：`lib/api/rate-limit.ts`（内存固定窗口，key=路由+IP+clientId）接入 `POST /api/charts`（10/分）、`/api/calibration/start`（20/分）、`/api/ai/interpret`（6/分，外部计费故最紧），超限 429 + `Retry-After`。**单实例内存态**，多实例需换共享存储（Redis）。
- **校准环节（Calibration）Phase 1–4**（设计见 `docs/superpowers/specs/2026-06-19-calibration-design.md`）：
  - Phase 1：八字引擎 `lib/bazi/engine.ts`（lunar-javascript 四柱/大运/流年）+ 探针生成 `lib/calibration/probes.ts`，纯函数 + 单测
  - Phase 2：时辰反推闭环——`lib/calibration/{scoring,rectify,service}.ts`、四个 `/api/calibration/*` 路由、`CalibrationPanel`/`ProbeQuestion`/`RectifyResult` 组件、Prisma 三张表（`CalibrationSession`/`CalibrationProbe`/`CalibrationAnswer`）+ migration
  - **已接入工作台**：`ChartWorkspace` 右栏在有命盘时渲染 `CalibrationPanel`；`unknownTime` 盘默认引导时辰校准，已知时辰盘可选主题校准；采用某时辰经 `onAdopted` 新建命盘并切换
  - Phase 3：emphasis 确认主题已**真正注入解读**——`/api/calibration/answer` 把 `confirmedThemes` 存进 `CalibrationSession.resultJson`，`/api/ai/interpret` 取该命盘最近一次已答 emphasis 会话的主题，经 `buildInterpretationPrompt(...，confirmedThemes)` 注入「已确认侧重主题」段落（带"严禁据此编造"护栏）。属**用户主动校准后才生效的 opt-in 软侧重**，未校准则无此段。
  - Phase 4（2026-06-22）：①**历史回显**——`CalibrationPanel` idle 阶段经 `/api/calibration/[chartRecordId]` 回显该盘上一次有结论的校准（emphasis 显示已确认侧重主题、rectify 显示最可能时辰+置信+是否已采用），`historyTick` 让「重新开始」回到 idle 也能看到本次结论；②**置信可视化**——`RectifyResult` 的似然进度条 + 高/中/低置信标签；③**探针 v2**——在 v1 基础上加 **四化探针**（流年命宫逢化禄/权/科→正、化忌→负，各上限 2、同年不双问）与 **天马驿动**（→move，上限 1，id `ziwei-tianma-*`）；四化随时辰旋转，是更强的时辰判别信号，总数仍 ≤30。
- 单测 63 例全绿；`tsc --noEmit`、`npm run build` 均通过
- **Playwright E2E**（`npm run test:e2e`，4 例）：`workspace.spec.ts`（主流程 + 时辰不详引导）、`ai-history.spec.ts`（AiPanel 切盘历史回显）、`calibration-history.spec.ts`（校准结论回显）；后两者用 Prisma 预置会话、**不**触发真实 AI。`global-setup.ts` 预热 dev 路由；`playwright.config.ts` 经 `@next/env` 的 `loadEnvConfig` 让测试进程读到 `DATABASE_URL`（POST /api/charts 与预置会话均需可用 DB）。
- AI 网关已**对接真实 API 实测**：DeepSeek 与 MiniMax M3 均能产出引用真实盘面、无幻觉的解读

### ⚠️ 已实现并已用真实 Postgres 手测
> 用 docker `postgres:16` 跑通整链路（迁移→起盘→校准→解读→隔离）：
- `/api/ai/interpret` **落库**（`AiSession`/`AiMessage`）：真实 DeepSeek 调用产出流式解读，DB 落 user+assistant 两条消息、`X-Session-Id` 头正常。✅
- **校准全链路**：emphasis（`confirmedThemes` 落 `resultJson`）、rectify（start→answer→ranking→adopt 新盘、session 置 `adopted`）。✅
- **归属隔离**：他人 `clientId` 读盘/起校准均 404。✅
- `AiPanel` / 校准历史回显已由上述 E2E 走真实浏览器验证。

### ❌ 尚未做 / 待修
- **真太阳时粒度**（改进项，非 bug）：当前以时辰中心做校正，边界附近精度有限；如要精确需把出生表单时辰改为「时:分」并接通到 `correctTrueSolarHour`。
- **限流仅单实例有效**：上线多实例 / serverless 前需把 `lib/api/rate-limit.ts` 换成共享存储（Redis）。
- **未配置 git remote / 未部署**：仓库无 remote、`gh` 未装；推送需提供远程 URL。曾明文传过的 DeepSeek/MiniMax key 用户明确**不轮换**。
- 用户账户 / 支付 / 管理后台 / 营销页（spec 明确不在首发范围）

## 6. 关键设计决策（改代码前必读）

1. **排盘委托 iztro**：`algorithm.ts` 不手写排盘。`iztro` 返回的 `palaces` 顺序是地支 **寅→丑**（非子→亥，也非命宫起头）。
2. **盘面按地支定位**：`ChartBoard.tsx` 用 `branchPosition[palace.branch]` 把每宫放到固定格子（寅在左下…），**不要**改回按数组下标渲染——那会让整盘旋转错位（这是本轮修复的 P0 bug）。`generate-chart.test.ts` 有"十二地支恰好各一次"的回归测试守护此前提。
3. **倪海厦立场**：飞星派工具（宫干自化、大限四化、来因宫、流年四化叠加）**有意不实现**。相关空壳类型/字段本轮已清理。新增功能请勿擅自引入飞星派逻辑。
4. **类型单一来源**：`Pattern` / `PatternCondition` 等只在 `lib/ziwei/types.ts` 定义，`patterns.ts` re-export。
5. **AI provider 抽象**：新增模型 = 在 `lib/ai/providers.ts` 的 `PROVIDER_DEFS` 加一项 + 配 `<PREFIX>_API_KEY`，无需改路由/前端。凭证只在服务端用，前端只经 `/api/ai/models` 拿 `{id,label}`。
6. **推理模型 token 预算**：MiniMax M3 会把数千 token 花在 `<think>` 推理上。`maxTokens` 是 **per-provider** 的（M3 默认 6000），不要用一个全局小值压低，否则答案会被截断成空白。`<think>` 段由 `createThinkFilter()` 流式安全剔除（支持标签跨 chunk 切断）。
7. **匿名归属**：没有账户系统，靠浏览器 `clientId`（localStorage）。所有读取命盘的接口都按 `clientId` 校验归属。
8. **设计系统集中在 CSS 变量**：主题色板/字体/组件类（`.panel`/`.btn`/`.chip`/`.panel-head` 等）全在 `app/globals.css` + `tailwind.config.ts`。改风格优先调 CSS 变量与这些类，别在各组件里散落硬编码颜色（旧版散落 `bg-white`/`amber-50` 已清掉）。详见 §11。
9. **图表零依赖**：运势 K 线是手写 SVG（`FortuneChart.tsx`），未引 recharts 等库。新图表沿用此法（可控、无 SSR 风险）。
10. **真太阳时自动覆盖时辰**：`generateChart` 在「有经度且时辰已知」时，会用 `lib/ziwei/solar-time.ts` 校正后的时辰（必要时连日期一起）排盘，并非用户原选时辰——`birthInfo.hour` 保留原值，校正详情在 `chart.solarTimeCorrection`、`timeSource='truesolar'`。任何依赖时辰的逻辑（如 prompt）应读 `solarTimeCorrection.correctedHour` 而非 `birthInfo.hour`。校正以时辰中心为代表时刻（粒度所限）。
11. **限流是内存固定窗口**：`lib/api/rate-limit.ts` 单实例有效；新增写/计费路由时套用 `checkRateLimit(rateLimitKey(route, request, clientId), {...})`，多实例上线须换 Redis。
12. **校准探针「先答后揭」**：`question` 中性、不得泄露盘面术语（大限/大运/桃花/煞/冲/四化…），盘面依据只放 `rationale`，作答后才揭示；`calibration-probes.test.ts` 有正则守护。新增规则务必遵守。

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
- `ai-prompt.test.ts` — prompt 构造（含出生时辰 / 真太阳时校正 / emphasis）+ SSE 解析 + `<think>` 过滤（含跨 chunk）
- `ai-providers.test.ts` — provider 注册表（仅列已配 key 的、env override、未配置抛错）
- `bazi-engine.test.ts` / `calibration-probes.test.ts`（含探针 v2：四化极性/上限/不泄露、时辰敏感性）/ `calibration-scoring.test.ts` — 校准三件套
- `fortune.test.ts` — 运势 OHLC 边界 / 当前大限标记 / 确定性
- `rate-limit.test.ts` — 限流固定窗口 / 重置 / 分键 / IP 解析
- `solar-time.test.ts` — 真太阳时校正（均时差、时辰映射、跨午夜、generateChart 集成）

`tests/e2e/`：`workspace.spec.ts`（主流程回归）+ `ai-history.spec.ts`（AiPanel 切盘历史回显）+ `calibration-history.spec.ts`（校准结论回显）+ `global-setup.ts`（预热）。后两者用 Prisma 预置会话、不调真实 AI。

跑：`npm run test`（单测 63 例）/ `npm run test:e2e`（需 `DATABASE_URL`）。

## 9. 安全与运维提醒

- **密钥**：曾在协作过程中明文传递的 DeepSeek / MiniMax key——用户明确**不轮换**。生产环境仍建议用平台 secret 注入，勿落仓库。
- **限流已加但仅单实例**：`lib/api/rate-limit.ts`（固定窗口，key=路由+IP+clientId）接入 `POST /api/charts`（10/分）、`/api/calibration/start`（20/分）、`/api/ai/interpret`（6/分），超限 429 + `Retry-After`，`rate-limit.test.ts` 覆盖窗口/重置/分键/IP。**内存态**，多实例部署须换共享存储（Redis）。
- **匿名归属**：无账户系统，全靠浏览器 `clientId`；所有读盘接口按 `clientId` 校验。

## 10. 建议的下一步优先级

> §5「下一步优先级」原列表已全部完成。剩余可选方向：

1. **推送 / 部署**：配置 git remote 后推 `bazi-workbench-implementation`；或合回 `master`。
2. **限流换共享存储（Redis）**——上线多实例前的前置项。
3. **真太阳时精确化**：出生表单时辰改「时:分」并接通 `correctTrueSolarHour`，消除时辰中心近似。
4. **运势 K 线增强**：流年级别细分 / hover 自定义 tooltip。
5. 视产品方向再议：用户账户 / 支付 / 管理后台 / 营销页（spec 明确不在首发范围）。

> 已完成：真实 Postgres 手测全链路（原 1）、Playwright E2E 主流程回归（原 2）。

## 11. UI / 设计系统（科技感 · 数据终端）

- **定位**：借「人生K线」的金融/交易看板气质，做成深色数据终端风（HUD/网格/辉光/玻璃拟态），而非古典命书风。
- **色板（CSS 变量，`app/globals.css`）**：底色近黑藏蓝 `--bg`；主强调电青 `--accent`(#34e4cf)；次强调琥珀 `--amber`；涨跌用 `--up`(绿)/`--down`(红)，K 线即用此二色。`--gold`/`--gold-bright` 为兼容旧类的别名，已指向琥珀系。
- **字体**：中文 `Noto Sans SC`；拉丁/标题 `Chakra Petch`（`.font-display`）；数字 `JetBrains Mono`（`.tnum` 等宽）。均经 Google Fonts `@import` 加载（需外网）。
- **组件类**：`.panel`（玻璃面板+HUD 角标）、`.panel-head`（青色全大写小标题，子 `svg` 为图标）、`.btn`/`.btn-primary`/`.btn-ghost`、`.chip`/`.chip-sihua`、`.label`、`.hairline`、`.rise`（入场动画）。
- **图标**：`components/ui/icons.tsx` 线性 SVG 集（罗盘/档案/网格/蜡烛/火花/靶心/钟），用于面板标题。
- **布局**：`ChartWorkspace` 两栏 `[300px | 1fr]`。左：排盘表单 + 命盘档案。主区自上而下：盘面(+宫位详情，xl 起并排)、运势 K 线、结果区（AI 解读 + 校准，xl 起两列）。**刻意不再有最右侧结果栏**（按需求调整）。
- ⚠️ E2E 依赖的文案/角色务必保留：按钮"起盘"（精确）、"开始时辰校准"、含"主题校准"的按钮；文本"暂无命盘""命盘"(精确)"当前年龄""地支序号"；标题角色"AI 解读"；以及各 `aria-label`（年份/月份/日期/时辰/城市/经度/模型/关注问题/补充说明）。改 UI 别动这些。

## 12. 运势「大限K线」（借鉴 curionox/lifekline）

- **思路**：把人生运势画成股票 K 线——本项目按**大限**（10 年一步）聚合成蜡烛。
- **打分（`lib/charts/fortune.ts`，纯函数）**：每步大限取其宫位（含对宫 0.4 权，三方四正的简化）的星曜打分——吉星/主星庙陷/煞星/四化（禄权科+、忌-），原始分经 `toIndex` 映射到 0–100 运势指数。`open=上一根 close`，`high/low` 由煞忌不稳定度派生，`up=close≥open`。
- **诚实口径**：这是**透明加权的盘面强弱推演，非命运预测**，UI 已标注（与校准设计 §10 心理学护栏一致）。不要把它包装成"科学算命"。
- **渲染（`components/chart/FortuneChart.tsx`）**：零依赖手写 SVG，含网格/面积渐变/辉光主线/蜡烛/当前大限高亮/坐标。点击蜡烛 → `onSelectBranch` 定位对应宫位（与盘面、inspector 联动）。
- **数据来源约束**：仅用现有 `ZiweiChart.daXians` + `palaces.stars`，未引流年；如要更细可加流年但需评估口径。
