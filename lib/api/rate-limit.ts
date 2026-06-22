/**
 * 轻量内存级速率限制（固定窗口计数）。
 *
 * 用于给写库 / 计费接口（POST /api/charts、校准 start、AI interpret）兜底，
 * 防止匿名 clientId 无限建盘 / 刷调用。单实例内存态，进程重启即清空；
 * 多实例部署需换成共享存储（Redis 等）——当前首发单实例足够。
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

// 惰性清理：每次检查时顺手回收已过期的桶，避免 key 空间无限增长。
let lastSweep = 0;
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** 距窗口重置的秒数（向上取整），用于 Retry-After。 */
  retryAfterSec: number;
}

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  /** 注入时钟，便于测试。 */
  now?: () => number;
}

/**
 * 固定窗口计数。同一 key 在 windowMs 内最多放行 limit 次。
 * 纯函数式行为（除内部计数表），无 I/O。
 */
export function checkRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const { limit, windowMs } = options;
  const now = options.now ? options.now() : Date.now();
  sweep(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSec: 0 };
  }

  if (bucket.count >= limit) {
    return { allowed: false, remaining: 0, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { allowed: true, remaining: limit - bucket.count, retryAfterSec: 0 };
}

/** 仅供测试：清空内存计数表。 */
export function resetRateLimitStore() {
  buckets.clear();
  lastSweep = 0;
}

/**
 * 从请求头取客户端 IP（取 x-forwarded-for 链首个），无则回退 unknown。
 * 反代/平台层会注入该头；本地直连可能为空。
 */
export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]!.trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

/** 组合限流 key：路由 + IP + 可选 clientId，避免跨路由相互影响。 */
export function rateLimitKey(route: string, request: Request, clientId?: string): string {
  return `${route}|${clientIp(request)}|${clientId ?? '-'}`;
}
