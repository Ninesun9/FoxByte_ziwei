# 命盘校准环节设计（Calibration）

> 创建：2026-06-19 · 状态：Draft（待评审后转 Plan）
> 关联：`2026-06-04-bazi-workbench-design.md`、`docs/HANDOVER.md`

## 1. 目标（Goal）

在排盘与 AI 解读之间，新增一个**校准环节**：系统根据盘面算出**可证伪的、绑定到具体年份的探针问题**，让用户回答"过去是否发生过某事件"，据此：

1. **时辰反推**：当出生时辰不详（或存疑）时，用用户确认的真实事件，对 12 个候选时辰打分排序，辅助确定正确时辰。
2. **解读软侧重**：当时辰已知时，用确认的事件主题，为后续 AI 解读提供高权重上下文。

校准必须同时具备**算学严谨性**（探针由盘面唯一确定）与**心理学正确性**（规避巴纳姆效应与冷读，见 §10）。

## 2. 关键决策（Decisions）

- **(a) 引擎：双引擎（C）。** 紫微斗数（iztro）负责出盘与时辰判别；八字/子平（lunar-javascript）负责大运/流年的时间锚点与交叉校验。
- **(b) 范围：两态都做。** 时辰反推闭环 + 已知时辰软侧重，分期交付（§16）。

## 3. 概念厘清（Terminology）

| 术语 | 含义 |
|---|---|
| 探针 Probe | 一条由盘面唯一确定、绑定年份/年龄、可二元判定的预测，例："28 岁前后是否经历重大环境变化？" |
| 命中判定 | 用户对探针的回答归一化为 `hit` / `miss` / `partial` / `unknown` |
| 时辰反推 Rectification | 用确认事件给 12 候选时辰打分排序的过程 |
| 软侧重 Emphasis | 已知时辰时，用确认主题调整解读侧重（非改盘） |
| 先答后揭 | 用户先回答，系统**之后**才展示盘面预测，防止泄题与诱导 |

## 4. 范围（Scope）

**本设计包含：**
- 八字引擎（四柱/大运/流年），仅用于时间锚点与校验。
- 探针生成（紫微 + 八字双来源）。
- 时辰反推：12 时辰枚举打分 + 采用某时辰生成新盘。
- 已知时辰软侧重：确认主题写入解读上下文。
- 校准会话/探针/回答的持久化。
- 校准 UI 面板与 API。

**本设计不包含：**
- 用户账户、支付。
- 完整的八字论命解读（八字只做锚点，不替代紫微解读）。
- 自动事件抽取（用户主动作答，不抓取外部数据）。
- 大模型微调（"微调"指消歧与侧重，不训练模型，见 §11）。

## 5. 核心原理（为什么可行，以及边界）

### 5.1 时辰对两套引擎的影响并不对称（关键约束）

- **紫微盘随时辰整体旋转**：命宫/身宫/十二宫归属与大限年龄段都依赖时辰 → 不同时辰给出**不同的预测事件年**。
- **八字的年/月/日柱与大运均与时辰无关**（大运顺逆取决于年干阴阳 + 性别；起运取决于节气与生日；都不含时辰），**仅时柱依赖时辰**。

**推论：时辰反推的判别力主要来自紫微引擎**（盘面随时辰变化）。八字的作用是：(1) 提供与时辰无关的大运/流年时间轴，做**交叉校验与锚定**；(2) 时柱相关探针作为补充判别。打分时**以紫微派生的预测年为主，八字时柱探针为辅**。

> 这条约束直接决定打分算法（§9）：不能用八字大运换运年去区分时辰——那对所有时辰都一样。

### 5.2 探针必须可证伪

只采用①类（年份锚定、可二元判定）探针进入校准回路；②类模糊性格陈述（巴纳姆型）一律不进校准（§10）。

## 6. 架构（Architecture）

```
现有：lib/ziwei/algorithm.ts  generateChart()  → 紫微盘（含 daXians、palaces、patterns）
新增：lib/bazi/engine.ts       buildBaziChart() → 四柱 + 大运 + 流年（lunar-javascript）
新增：lib/calibration/probes.ts      buildProbes(ziwei, bazi) → Probe[]
新增：lib/calibration/rectify.ts     rectifyHour(birth, answers) → 候选时辰排名 + 置信
新增：lib/calibration/scoring.ts     纯函数打分（可单测）
```

- 八字引擎封装 `lunar-javascript`：`Solar.fromYmdHms(...).getLunar().getEightChar()`；大运 `ec.getYun(genderInt).getDaYun()`（每步 `getStartAge()` / `getGanZhi()` / `getStartYear()`），流年 `daYun.getLiuNian()`（`getYear()` / `getGanZhi()` / `getAge()`）。**已实测可用**（见 HANDOVER 验证记录）。
- 校准逻辑全部为**确定性纯函数**，LLM 只负责"措辞自然化"与"最终叙述整合"，不进入打分路径（§11）。

## 7. 探针生成（Probe Generation）

`Probe` 结构：

```ts
interface Probe {
  id: string;
  year: number;            // 锚定公历年
  age: number;             // 对应虚岁
  theme: ProbeTheme;       // 'relationship'|'career'|'move'|'health'|'wealth'|'family'|'turning'
  polarity: 'positive' | 'negative' | 'neutral';
  source: 'ziwei' | 'bazi';
  rationale: string;       // 盘面依据（仅在"揭示"后展示给用户）
  question: string;        // 中性措辞、可二元判定
}
```

**v1 规则集（可证伪、依赖现有数据）：**

紫微来源（`source:'ziwei'`，参与时辰判别）：
- 大限换限年（`daXians[].startAge`）→ `turning`：阶段/环境转折。
- 流年命宫落入夫妻/官禄/疾厄/财帛宫 → 对应 `relationship`/`career`/`health`/`wealth`。
- 桃花星（红鸾、天喜）所在宫的流年 → `relationship`。
- 驿马 → `move`；煞星（擎羊/陀罗/火/铃）密集的大限 → `negative` 低谷期。

八字来源（`source:'bazi'`，主要用于校验/锚定，**不用于时辰判别**）：
- 大运换运年 → `turning`（与时辰无关，仅作时间轴参照）。
- 流年地支与日支/年支六冲 → `negative` 动荡；与命局桃花/将星会 → 对应主题。

> 规则集 v1 刻意**精简且全部可证伪**；十神/格局类细则留 v2，需要时再加 helper。每条规则单测覆盖。

## 8. 已知时辰：软侧重流程（Emphasis Mode）

1. 生成探针（同 §7），全部走"先答后揭"。
2. 用户作答；命中的探针其 `theme` 记为**已确认主题**。
3. 已确认主题以**显式标注的高权重上下文**注入解读 prompt（`lib/ai/prompt.ts` 扩展一个可选段落："用户已用过往真实事件确认以下主题成立：…，解读时可适当加重，但不得据此编造未提供的事实"）。
4. **防确认偏误护栏**：只有①类事件确认才计入；模糊性格认同不计入；UI 明确告知"这是辅助侧重，非提高准确率"。

## 9. 时辰反推（Time Rectification）

**前置**：仅当 `unknownTime === true` 或用户主动发起"校正时辰"时启用。

**算法（确定性、可单测）：**

```
输入：birth（不含确定时辰）、用户已确认事件 answers[]（year, theme, response）
for h in 0..11:                      # 枚举 12 时辰
  chart_h = generateChart({...birth, hour:h, unknownTime:false})
  P_h = buildProbes(chart_h, bazi).filter(source === 'ziwei')   # 仅时辰敏感探针
  score_h = Σ over answers e:
      + W_hit      if e 命中 P_h 中同年同主题预测
      + W_partial  if 主题相符但年份差 ≤1
      - W_falsePos if P_h 强预测某主题年而用户明确 miss   # 负证据，关键
      0            if unknown
归一化：likelihood_h = softmax(score_h)
输出：按 likelihood 降序的 12 时辰；置信 = top1 与 top2 的间距（margin）
```

**输出与交互：**
- 返回 12 时辰排名 + 相对似然 + 置信等级（高/中/低，由 margin 决定）。
- 置信低时**明确告知"无法可靠区分"**，不强行给单一答案。
- 用户可"采用"某时辰 → 调 `adopt`（§13）生成**新的 ChartRecord**（原记录不可变）。

**诚实声明**：这是**透明加权的启发式排序**，非严格贝叶斯后验；权重与依据对用户可见。文案不得宣称"科学定时辰"。

**边界处理**：早/晚子时跨日会影响八字日柱（§15）；真太阳时未实现（见 HANDOVER），反推基于钟表时辰，需在结果中标注此前提。

## 10. 心理学与伦理（Psychology & Ethics）

**四条交互铁律（强制）：**
1. **先答后揭**：先收集用户回答，再展示盘面预测与依据（`rationale` 默认隐藏，作答后才显示）。
2. **强制可证伪**：每个探针带明确时间窗、可二元判定；提供"没有此事"并将其作为**有效负证据**计分。
3. **中性措辞、可拒答**：避免恐吓/宿命表述；任何探针可"跳过/记不清"。
4. **自省定位**：UI 文案明确"这是自省与一致性校验工具，非命运断言"。

**显式风险登记**：巴纳姆效应、确认偏误/主观验证、冷读结构。设计通过"只用①类探针 + 先答后揭 + 负证据计分"系统性规避。

## 11. "微调"的真实含义（Expectation Setting）

不训练/不 fine-tune 大模型。校准能做到的三层（价值递减）：
1. **消歧盘面参数**（主要是时辰）——真实、可量化、最有价值。
2. **调解读侧重**（§8）——软调整，需护栏。
3. **沉淀评测集**——确认事件入库，为将来评估模型准确率提供数据。

LLM 在本环节的职责仅限：把结构化 `Probe.question` 措辞自然化；把已确认主题整合进最终解读叙述。**打分与判别全程不依赖 LLM。**

## 12. 数据模型（Data Model）

新增 Prisma 模型（与现有 `ChartRecord` 关联，保留 `User` 未来扩展空间）：

### CalibrationSession
- `id`
- `chartRecordId`（关联 ChartRecord）
- `mode`：`rectify` | `emphasis`
- `status`：`open` | `answered` | `adopted` | `closed`
- `resultJson` 可选（rectify 的排名与置信结果）
- `createdAt` / `updatedAt`

### CalibrationProbe
- `id`
- `sessionId`
- `year` / `age`
- `theme` / `polarity` / `source`
- `question` / `rationale`
- `createdAt`

### CalibrationAnswer
- `id`
- `probeId`
- `response`：`hit` | `miss` | `partial` | `unknown`
- `note` 可选（用户补充）
- `createdAt`

> 采用某时辰时**不修改原 ChartRecord**，而是新建一条 ChartRecord（`hour` 确定、`unknownTime=false`），并在 session 记 `adopted`。

## 13. API 设计（API Design）

### `POST /api/calibration/start`
输入：`clientId`、`chartRecordId`、`mode`
输出：`sessionId`、`probes[]`（**仅 question，不含 rationale/预测**，实现先答后揭）
行为：校验归属；生成探针；落 session+probes。

### `POST /api/calibration/answer`
输入：`clientId`、`sessionId`、`answers[]`（probeId → response, note?）
输出：
- `mode=rectify`：`ranking[]`（hour、likelihood、置信）+ 各探针 `rationale`（此时才揭示）
- `mode=emphasis`：`confirmedThemes[]` + `rationale`
行为：落 answers；rectify 时调 `rectifyHour` 计算并存 `resultJson`。

### `POST /api/calibration/adopt`
输入：`clientId`、`sessionId`、`hour`
输出：`{ chartId, chart }`（新盘）
行为：以选定时辰新建 ChartRecord；session 置 `adopted`。

### `GET /api/calibration/:chartRecordId?clientId=...`
输出：该命盘的校准历史（sessions + probes + answers）。

所有接口沿用现有 `clientId` 归属校验与 `writeApiLog`。

## 14. 组件结构（Components）

- `components/calibration/CalibrationPanel.tsx` —— 校准入口与步骤容器（先答后揭分两屏）。
- `components/calibration/ProbeQuestion.tsx` —— 单条探针作答（是/否/部分/记不清 + 备注）。
- `components/calibration/RectifyResult.tsx` —— 12 时辰排名、置信、"采用"按钮。
- 集成位置：`ChartWorkspace` 中盘面下方或 `AiPanel` 旁；时辰不详的盘默认引导进入 `rectify`，已知时辰盘可选 `emphasis`。

## 15. 错误处理与边界（Edge Cases）

- **时辰不详但用户拒绝作答**：保持按子时排盘并标注，不阻断解读。
- **早/晚子时跨日**：八字日柱受影响；八字引擎需明确采用的子时规则，并在探针 `rationale` 标注。
- **真太阳时未实现**：反推基于钟表时辰，结果标注此前提（避免与未来真太阳时功能冲突）。
- **答案过少**：confirmed 事件 < 阈值（如 2）时，rectify 返回"信息不足"，不给排名。
- **provider/LLM 失败**：仅影响"措辞自然化"，探针有模板兜底；打分不受影响。

## 16. 分期（Phasing）

1. **Phase 1 — 八字引擎 + 探针生成**：`lib/bazi/engine.ts`、`lib/calibration/probes.ts` + 单测。无 UI。
2. **Phase 2 — 时辰反推闭环**：`rectify.ts`/`scoring.ts`、三个 API、`CalibrationPanel`+`RectifyResult`、adopt 新盘。含合成数据回归测试（取真值时辰→生成事件→回灌→断言排名第一）。
3. **Phase 3 — 已知时辰软侧重**：emphasis 流程、解读 prompt 扩展、护栏文案。
4. **Phase 4 — 打磨**：历史回显、伦理文案、置信可视化、八字探针 v2 规则。

## 17. 测试策略（Testing）

- `bazi/engine`：四柱/大运/流年与已知样例比对（固定生日快照）。
- `calibration/probes`：每条规则的命中/不命中用例；探针均可二元判定。
- `calibration/scoring`：合成实验——选定真值时辰 h*，由其盘生成事件作为 answers，断言 `rectifyHour` 将 h* 排第一；并验证负证据能拉低错误时辰。
- 现有 20 个用例继续保持绿。

## 18. 环境（Environment）

无新增必填变量。复用现有 `DATABASE_URL` 与 AI provider 配置。LLM 措辞自然化复用 `lib/ai`。

## 19. 待解问题（Open Questions）

- 八字探针 v2 是否引入十神/格局（需评估 lunar-javascript 能力与复杂度）。
- 时辰反推的权重（W_hit/W_partial/W_falsePos）初值与是否暴露给高级用户。
- emphasis 模式是否默认开启（建议默认关闭、明确标注，防确认偏误）。
- 采用新时辰后，是否自动迁移原盘的 AI 会话历史（默认不迁移）。
