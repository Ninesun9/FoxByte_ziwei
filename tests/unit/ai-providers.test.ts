import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getAvailableModels, resolveProvider } from '@/lib/ai/providers';

const KEYS = ['DEEPSEEK_API_KEY', 'MINIMAX_API_KEY', 'DEEPSEEK_MODEL', 'DEEPSEEK_BASE_URL', 'DEEPSEEK_LABEL'];

describe('ai providers', () => {
  const saved: Record<string, string | undefined> = {};
  beforeEach(() => {
    KEYS.forEach(k => (saved[k] = process.env[k]));
    KEYS.forEach(k => delete process.env[k]);
  });
  afterEach(() => {
    KEYS.forEach(k => {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    });
  });

  it('only lists providers whose api key is configured', () => {
    expect(getAvailableModels()).toEqual([]);
    process.env.DEEPSEEK_API_KEY = 'k1';
    const models = getAvailableModels();
    expect(models.map(m => m.id)).toEqual(['deepseek']);
  });

  it('resolves credentials and honors env overrides', () => {
    process.env.DEEPSEEK_API_KEY = 'k1';
    process.env.DEEPSEEK_MODEL = 'custom-model';
    process.env.DEEPSEEK_BASE_URL = 'https://example.com/v1/';
    process.env.DEEPSEEK_LABEL = 'Custom';
    const p = resolveProvider('deepseek');
    expect(p.model).toBe('custom-model');
    expect(p.baseUrl).toBe('https://example.com/v1'); // trailing slash trimmed
    expect(p.label).toBe('Custom');
  });

  it('throws for an unconfigured model', () => {
    expect(() => resolveProvider('minimax')).toThrow();
  });
});
