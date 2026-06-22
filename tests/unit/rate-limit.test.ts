import { afterEach, describe, expect, it } from 'vitest';
import { checkRateLimit, clientIp, rateLimitKey, resetRateLimitStore } from '@/lib/api/rate-limit';

afterEach(() => resetRateLimitStore());

describe('checkRateLimit', () => {
  it('allows up to the limit then blocks within the window', () => {
    const opts = { limit: 3, windowMs: 60_000, now: () => 1_000 };
    expect(checkRateLimit('k', opts).allowed).toBe(true);
    expect(checkRateLimit('k', opts).allowed).toBe(true);
    const third = checkRateLimit('k', opts);
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);
    const fourth = checkRateLimit('k', opts);
    expect(fourth.allowed).toBe(false);
    expect(fourth.retryAfterSec).toBe(60);
  });

  it('resets after the window elapses', () => {
    const first = { limit: 1, windowMs: 10_000, now: () => 0 };
    expect(checkRateLimit('k', first).allowed).toBe(true);
    expect(checkRateLimit('k', first).allowed).toBe(false);
    // window passed
    expect(checkRateLimit('k', { limit: 1, windowMs: 10_000, now: () => 10_001 }).allowed).toBe(true);
  });

  it('keeps separate counters per key', () => {
    const opts = { limit: 1, windowMs: 60_000, now: () => 0 };
    expect(checkRateLimit('a', opts).allowed).toBe(true);
    expect(checkRateLimit('b', opts).allowed).toBe(true);
    expect(checkRateLimit('a', opts).allowed).toBe(false);
  });
});

describe('clientIp / rateLimitKey', () => {
  it('takes the first hop of x-forwarded-for', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' } });
    expect(clientIp(req)).toBe('1.2.3.4');
  });

  it('falls back to x-real-ip then unknown', () => {
    expect(clientIp(new Request('http://x', { headers: { 'x-real-ip': '9.9.9.9' } }))).toBe('9.9.9.9');
    expect(clientIp(new Request('http://x'))).toBe('unknown');
  });

  it('composes route + ip + clientId', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1.1.1.1' } });
    expect(rateLimitKey('/api/charts', req, 'cid')).toBe('/api/charts|1.1.1.1|cid');
    expect(rateLimitKey('/api/charts', req)).toBe('/api/charts|1.1.1.1|-');
  });
});
