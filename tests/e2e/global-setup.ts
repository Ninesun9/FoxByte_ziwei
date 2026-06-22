import type { FullConfig } from '@playwright/test';

/**
 * 预热：dev 模式下 Next 路由首次命中才编译，首个 POST /api/charts 可能 >10s，
 * 会拖垮第一个用例的断言超时。webServer 就绪后先打一发把该路由编译热，
 * 让各用例都跑在已编译的路由上（保持紧凑的断言超时）。尽力而为，失败不阻断。
 */
export default async function globalSetup(_config: FullConfig) {
  const base = 'http://127.0.0.1:3000';
  try {
    await fetch(`${base}/api/health`);
    await fetch(`${base}/api/charts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: 'e2e-warmup-client',
        year: 1990,
        month: 5,
        day: 12,
        hour: 4,
        gender: 'male',
      }),
    });
  } catch {
    // 预热失败不影响测试本身，仅可能让首个用例更慢
  }
}
