import { expect, test } from '@playwright/test';
import { prisma } from '../../lib/db/prisma';

/**
 * AiPanel 历史回显回归：切到一张已有解读的命盘时，面板应回显该盘最近一次
 * assistant 消息——不触发真实 AI 调用（直接用 Prisma 预置 AiSession/AiMessage）。
 *
 * 归属链：localStorage 的 clientId → 命盘 clientId → 会话所属命盘，三者必须一致，
 * 否则 /api/ai/sessions 会因归属校验 404 而回显空白。
 */

const CLIENT_ID = `e2e-history-${Date.now()}`;
const MARKER = `【E2E回显标记-${Date.now()}】这是预置的历史解读正文，用于断言切盘回显。`;

let chartId = '';

test.beforeAll(async ({ request }) => {
  // 用与浏览器一致的 clientId 起一张盘（走真实建盘接口，含归属字段）
  const res = await request.post('/api/charts', {
    data: { clientId: CLIENT_ID, year: 1990, month: 5, day: 12, hour: 4, gender: 'male' },
  });
  expect(res.ok()).toBeTruthy();
  chartId = (await res.json()).chartId as string;

  // 预置一次「已完成」解读会话：user 提问 + assistant 正文（带标记）
  await prisma.aiSession.create({
    data: {
      chartRecordId: chartId,
      model: 'e2e-fake-model',
      topic: '事业',
      status: 'done',
      messages: {
        create: [
          { role: 'user', content: '事业方向如何？' },
          { role: 'assistant', content: MARKER },
        ],
      },
    },
  });
});

test.afterAll(async () => {
  // 级联删除会话/消息
  if (chartId) await prisma.chartRecord.deleteMany({ where: { id: chartId } });
  await prisma.$disconnect();
});

test('切到已有解读的命盘 → AiPanel 回显最近一次 assistant 正文', async ({ page }) => {
  // 先把 clientId 注入 localStorage，确保归属匹配（在任何页面脚本运行前）
  await page.addInitScript(id => {
    window.localStorage.setItem('bazi-client-id', id);
  }, CLIENT_ID);

  await page.goto(`/charts/${chartId}`);

  // 命盘加载完成（中央"命盘"出现）后，AI 面板应已回显预置正文
  await expect(page.getByText('命盘', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'AI 解读' })).toBeVisible();
  await expect(page.getByText(MARKER)).toBeVisible();
});
