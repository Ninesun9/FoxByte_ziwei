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
  - **Phase 7（2026-06-23）·「运程解析」+ 校准面板去重**：
    - **运程解析**：点击运势K线的任一**大运**或**流年**蜡烛 → 下方「运程解析」面板（`components/chart/PeriodAnalysisPanel.tsx`）显示该期解析。逻辑在纯函数 `lib/charts/period-analysis.ts`（`analyzePeriod(chart, fortune, sel)`，复用 `buildFortuneSeries` 的 candles/flowYears）：命宫所落本命宫位、主星(庙陷)、四化(吉化/化忌)、煞星、吉星、对宫拱照、运势指数+偏旺/平/弱，口径化要点；流年附八字干支。`FortuneChart` 新增 `selectedPeriod`/`onSelectPeriod`，大限点击同时展开流年+定位解析，流年点击高亮+解析；`ChartWorkspace` 默认解析当前大限。单测 `period-analysis.test.ts`。
    - **删除旧校准面板**：`CalibrationPanel`（forced-choice 反推 + emphasis 主题校准）与 `ProbeQuestion` 已从工作台移除并删除文件；校准入口现仅保留 **应期验证（EventCalibration）**。同删过时 E2E `calibration-history.spec.ts`（专测旧面板回显）。`RectifyResult` 保留（EventCalibration 复用）。`/api/calibration/{start,answer}` 路由与 `buildProbes`(binary)/forced-choice 选项暂留为后端死代码（无 UI 引用，低风险；`buildRectifyProbes`/`scoring`/`rectifyFromObservations` 仍被 ai-start/ai-verdict 使用）。
  - **Phase 6（2026-06-23）·「应期验证（AI 校准）」混合：规则定锚 + AI 推理成文**：
    - **动机**：旧 emphasis（主题校准，时辰已知盘走的路径）仍是泛化是/否题，用户反馈"还是套路化"。本期新增**应期验证**：像真正命理师那样按《三命通会》《滴天髓》应期验证法，**分领域、带盘面依据与置信**地用已发生事件校准出生时间。对已知/未知时辰盘都可用。
    - **八字引擎扩展**（`lib/bazi/engine.ts`，纯函数 + 单测）：新增**十神**（各柱天干相对日主，生克+阴阳推导）、**神煞**（日支三合求驿马/桃花/华盖/将星地支）、**大运十神**、日主/日主五行。给 AI 提供可引用的接地事实，降低幻觉。
    - **规则定锚**：`/api/calibration/ai-start` 用 `buildRectifyProbes` 取"对时辰最敏感的年份"喂给提示词，AI 优先就这些年设计**判别性**问题（能区分时辰、可证伪、**不泄露盘面术语**）；其余为**侧写**问题（带置信、不得用高基准率冷读冒充命中）。
    - **AI 成文**：`lib/ai/calibration-prompt.ts` 把紫微十二宫 + 八字四柱(带十神) + 神煞 + 大运 + 敏感年份组装，令模型输出 JSON 问卷（intro 含时间精度警告 + groups 分领域问题）。`lib/ai/stream.ts` 加 `collectChat`（复用流式+`<think>`过滤累积全文）与 `extractJson`。
    - **判断**：`/api/calibration/ai-verdict` 收自由文本+快捷标签（对/错/部分/不确定）回答 → AI 综述：时辰是否可信/偏哪个方向/是否需真太阳时·日柱修正 + 命中小结 + 下一轮建议 + 未来 2026-2036 节点。两接口均限流 6/分（AI 计费）。
    - **复用现有表**：`CalibrationSession.mode='event'`，问卷存为 `CalibrationProbe(kind='event'，options 存 title/discriminative/confidence)`，回答存 `CalibrationAnswer(note=自由文本, choice=标签)`，verdict 存 `resultJson`。
    - **UI**：`components/calibration/EventCalibration.tsx`（自带 model 下拉/生成/分组作答/判断），在 `ChartWorkspace` 作为**主校准入口**置于机械反推之上。
    - **深度融合（同日完成，原 round-2）**：`ai-verdict` 现让 AI 同时输出 `{observations, verdict}`——observations 是从自由文本回答里**抽取的结构化事件**（{year, kind:area|direction, value}，只取已证实+带具体年份的）。服务端经 `rectifyFromObservations`（`lib/calibration/rectify.ts` 新增纯函数）把观测喂回 **Phase 5 的机械打分**（`yearPredictionsForHour`/`scoreHour`/softmax）→ **数值化时辰排名 + 置信**，与散文判断一并返回。`EventCalibration` 在 verdict 阶段复用 `RectifyResult` 渲染排名 +「采用」（经现有 `/api/calibration/adopt` 起新盘，`onAdopted` 切换）。**分工**：AI 负责语言理解/抽取，规则引擎负责时辰似然数学；既对话化又可复现。
    - **token 上限**：分组问卷/verdict 的 JSON 较长，DeepSeek 默认 1600 会截断成非法 JSON → `streamChatCompletion`/`collectChat` 加 `maxTokens` 覆盖参数，两路校准调用用 `max(provider, 4000)`。
    - 实测：DeepSeek 对 2000-05-18 午时盘生成 15 题分组问卷（依据引用驿马/官禄宫天机巨门/疾厄七杀等真实盘面）；verdict 抽取 6 条 observations → 机械排名收敛到卯时 93%（置信高）；散文判断能据错位回答指出"按年份对应作答才有效、建议核对真太阳时"。单测 74 例全绿。
  - **Phase 5（2026-06-23）·「强判别问题 + 未来关键节点」**：
    - **反推问题升级为强迫选择**（替换原"某主题是否发生过"的是/否题——基准率近 100%、几乎不可证伪、判别力≈0）。新增两类题（`probes.ts` 的 `ProbeKind`：`area`/`direction`，`binary` 仅 emphasis 沿用）：
      - **area·主导领域**：同一年不同时辰把流年命宫落到不同宫位 → 强迫从「感情/事业/迁移/健康/财/家庭/都没有」中选一项（选项**固定全列**，不随盘面增删 → 不泄露）。选中=与该时辰预测一致 +；预测了别的领域却被否认 −（负证据）；"都没有"对预测有事的时辰是负证据。
      - **direction·方向**：同一年不同时辰让命宫所在宫逢吉化(上行)/化忌(下行) → 选上行/下行/平稳。
    - **选题=信息量最大**：`rectify.ts` 逐年统计 12 时辰预测分歧（基尼不纯度），挑分歧最大的若干年，选中项之间隔 ≥3 年分散一生，上限 10 题。
    - **数据模型**：`CalibrationProbe` 加 `kind`/`options(Json)`，`CalibrationAnswer` 加 `choice`（migration `20260623025206_calibration_forced_choice`）。`answer` 接口按 kind 校验 choice、落 `choice` 列、按 kind+choice 喂 `scoreHour`。`scoring.ts` 改为基于「逐年预测 `PredictionByYear`(theme+polarity)」打分。
    - **未来关键节点**（`lib/charts/keynodes.ts` 纯函数 + `components/chart/KeyNodes.tsx`，工作台校准旁）：用**已确定时辰**的盘把同一套规则前推 ~15 年（换大限/命宫逢化禄权·机遇/化忌·留意/桃花/天马驿动/煞聚低谷），输出"年份+性质+盘面依据"，只读、诚实标注非预测；时辰不详时引导先反推。**口径**：仍只用本命四化（不引飞星派流年四化），流年命宫按 `(年-4)%12` 轮转、age=年−出生年（与运势K线同源）。
    - **顺手修复**：`CalibrationPanel.start()` 漏调 `setSessionId(data.sessionId)`，导致 UI 走"开始校准→提交"必报 `sessionId is required`（旧 E2E 用 Prisma 预置会话未覆盖此路径）。已修。
    - 测试：`calibration-scoring.test.ts` 重写（area/direction 打分、合成真值反推、问题集边界/不泄露）、新增 `keynodes.test.ts`；单测共 71 例全绿。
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
4. **运势 K 线增强**：~~流年级别细分~~（2026-06-23 已做，见 §12）/ hover 自定义 tooltip。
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
- **数据来源约束**：仅用现有 `ZiweiChart.daXians` + `palaces.stars`。
- **流年下钻（2026-06-23）**：`buildFortuneSeries` 现为**每步大限再细分 10 根流年蜡烛**（`FortuneCandle.flowYears`）。口径：流年命宫按**流年地支**（`(公历年-4)%12`，子=0；公历年=出生年+age，与 `currentAge=currentYear-year` 同源）在十二宫轮转，对其所落**本命宫位**的星曜（含对宫 0.4 权）同法打分——**四化仍以本命年干为准、固定不动，未引入飞星派的流年四化叠加**（守 §6 决策 #3）。`FortuneChart` 改为 client 组件：上带大限走势可点击，默认展开当前大限（`currentDaXianIndex`），下带渲染该限流年（age+干支标签、当前年高亮），点击大限切换展开、点击任一蜡烛 `onSelectBranch` 联动盘面。单测见 `fortune.test.ts`（流年边界/地支落宫/当前年标记）。
