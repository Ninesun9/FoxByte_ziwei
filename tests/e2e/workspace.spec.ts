import { expect, test } from '@playwright/test';

test.describe('紫微斗数工作台主流程', () => {
  test('起盘 → 盘面 → 宫位详情 → 主题校准入口（已知时辰）', async ({ page }) => {
    await page.goto('/workspace');

    // 起盘按钮可见且表单有默认出生资料（1990-5-12 时辰4 男）
    const submit = page.getByRole('button', { name: '起盘', exact: true });
    await expect(submit).toBeVisible();

    // 起盘前无命盘
    await expect(page.getByText('暂无命盘')).toBeVisible();

    await submit.click();

    // 盘面渲染：中央"命盘"与"当前年龄"
    await expect(page.getByText('命盘', { exact: true })).toBeVisible();
    await expect(page.getByText(/当前年龄/)).toBeVisible();

    // 起盘成功后 URL 切到 /charts/{id}
    await expect(page).toHaveURL(/\/charts\/[\w-]+$/);

    // 点击命宫宫位 → 右栏详情显示"地支序号"
    await page.getByRole('button').filter({ hasText: '命宫' }).first().click();
    await expect(page.getByText(/地支序号/)).toBeVisible();

    // 已知时辰：校准面板提供"主题校准（辅助）"入口
    await expect(page.getByRole('button', { name: /主题校准/ })).toBeVisible();

    // AI 解读面板已渲染（不触发真实调用）
    await expect(page.getByRole('heading', { name: 'AI 解读' })).toBeVisible();
  });

  test('时辰不详 → 起盘后引导时辰校准', async ({ page }) => {
    await page.goto('/workspace');

    // 勾选"时辰不详"
    await page.getByText('时辰不详').click();

    await page.getByRole('button', { name: '起盘', exact: true }).click();

    await expect(page.getByText('命盘', { exact: true })).toBeVisible();

    // 时辰不详盘默认引导"开始时辰校准"
    await expect(page.getByRole('button', { name: '开始时辰校准' })).toBeVisible();
  });
});
