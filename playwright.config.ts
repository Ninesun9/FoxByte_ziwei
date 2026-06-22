import { defineConfig, devices } from '@playwright/test';
import { loadEnvConfig } from '@next/env';

// 让测试进程也读到 .env.local（DATABASE_URL）：history-echo 用例直接用 Prisma 预置会话。
loadEnvConfig(process.cwd());

/**
 * 端到端回归：覆盖"起盘 → 盘面 → 宫位详情 → 校准入口"主流程。
 * 需要可用的 DATABASE_URL（由 .env.local 提供，POST /api/charts 会写库）。
 * 不依赖外部 AI provider——AI 解读的真实调用不纳入自动回归（外部、计费、不稳定）。
 */
export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:3000/workspace',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
