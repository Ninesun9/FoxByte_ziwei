import { expect, test } from '@playwright/test';
import { prisma } from '../../lib/db/prisma';

/**
 * 校准历史回显回归：切到一张做过校准的命盘时，校准面板 idle 阶段应回显上一次结论
 * ——不重跑校准（直接用 Prisma 预置一条已答 emphasis 会话）。
 */

const CLIENT_ID = `e2e-calhist-${Date.now()}`;
let chartId = '';

test.beforeAll(async ({ request }) => {
  // 已知时辰盘（idle 阶段才会走 emphasis 分支并显示历史）
  const res = await request.post('/api/charts', {
    data: { clientId: CLIENT_ID, year: 1990, month: 5, day: 12, hour: 4, gender: 'male' },
  });
  expect(res.ok()).toBeTruthy();
  chartId = (await res.json()).chartId as string;

  // 预置一条已确认 career 主题的 emphasis 会话
  await prisma.calibrationSession.create({
    data: {
      chartRecordId: chartId,
      mode: 'emphasis',
      status: 'answered',
      resultJson: { confirmedThemes: ['career'] },
    },
  });
});

test.afterAll(async () => {
  if (chartId) await prisma.chartRecord.deleteMany({ where: { id: chartId } });
  await prisma.$disconnect();
});

test('切到已校准的命盘 → 校准面板回显上次确认的侧重主题', async ({ page }) => {
  await page.addInitScript(id => {
    window.localStorage.setItem('bazi-client-id', id);
  }, CLIENT_ID);

  await page.goto(`/charts/${chartId}`);

  await expect(page.getByText('命盘', { exact: true })).toBeVisible();
  await expect(page.getByText('上次校准')).toBeVisible();
  await expect(page.getByText('事业/工作')).toBeVisible(); // THEME_LABEL.career
});
