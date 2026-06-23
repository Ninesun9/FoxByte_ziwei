const STORAGE_KEY = 'bazi-client-id';
let memoryId = '';

/** 生成匿名 id，兼容老浏览器（crypto.randomUUID 需 Safari 15.4+/安全上下文）与禁用存储环境 */
function genId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const b = crypto.getRandomValues(new Uint8Array(16));
      b[6] = (b[6] & 0x0f) | 0x40;
      b[8] = (b[8] & 0x3f) | 0x80;
      const h = Array.from(b, x => x.toString(16).padStart(2, '0'));
      return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h.slice(8, 10).join('')}-${h.slice(10, 16).join('')}`;
    }
  } catch {
    /* fall through */
  }
  return `cid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getClientId() {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing) return existing;
    const id = genId();
    window.localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    // localStorage 被禁用（隐私模式/拦截 cookie）→ 用会话内稳定 id，不崩溃
    if (!memoryId) memoryId = genId();
    return memoryId;
  }
}
