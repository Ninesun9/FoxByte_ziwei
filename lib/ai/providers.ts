/**
 * AI 模型 provider 注册表
 *
 * 所有 provider 走 OpenAI 兼容的 /chat/completions 接口，差异仅在 env 配置。
 * 凭证（apiKey）只在服务端使用，绝不下发给浏览器——客户端只能拿到 { id, label }。
 *
 * 新增 provider：在 PROVIDER_DEFS 里加一项即可，配齐对应 env（至少 *_API_KEY）就会自动可用。
 */

export interface ProviderConfig {
  id: string;
  label: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  /** 单次生成上限（含推理模型的 <think> 段，故推理模型需更高额度）*/
  maxTokens: number;
}

interface ProviderDef {
  id: string;
  defaultLabel: string;
  defaultBaseUrl: string;
  defaultModel: string;
  /** 默认 token 上限；推理模型（如 M3）须为 reasoning + answer 预留充足额度 */
  defaultMaxTokens: number;
  /** 环境变量前缀，例如 DEEPSEEK → DEEPSEEK_API_KEY / DEEPSEEK_MODEL / ... */
  envPrefix: string;
}

const PROVIDER_DEFS: ProviderDef[] = [
  {
    id: 'deepseek',
    defaultLabel: 'DeepSeek V4 Flash',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    defaultMaxTokens: 1600,
    envPrefix: 'DEEPSEEK',
  },
  {
    id: 'minimax',
    defaultLabel: 'MiniMax M3',
    defaultBaseUrl: 'https://api.minimax.chat/v1',
    defaultModel: 'minimax-m3',
    // M3 是推理模型，<think> 段可吃掉数千 token，须给答案留足空间
    defaultMaxTokens: 6000,
    envPrefix: 'MINIMAX',
  },
];

function env(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

function resolveDef(def: ProviderDef): ProviderConfig | null {
  const apiKey = env(`${def.envPrefix}_API_KEY`);
  if (!apiKey) return null; // 未配置 key 的 provider 视为不可用
  // 优先级：per-provider 显式 env > provider 专属默认（推理模型已调高，不被全局值压低）
  const maxTokensEnv = env(`${def.envPrefix}_MAX_TOKENS`);
  return {
    id: def.id,
    label: env(`${def.envPrefix}_LABEL`) ?? def.defaultLabel,
    baseUrl: (env(`${def.envPrefix}_BASE_URL`) ?? def.defaultBaseUrl).replace(/\/+$/, ''),
    apiKey,
    model: env(`${def.envPrefix}_MODEL`) ?? def.defaultModel,
    maxTokens: maxTokensEnv ? Number(maxTokensEnv) : def.defaultMaxTokens,
  };
}

/** 当前已配置（apiKey 就绪）的 provider 完整配置，含凭证——仅服务端使用 */
export function getConfiguredProviders(): ProviderConfig[] {
  return PROVIDER_DEFS.map(resolveDef).filter((p): p is ProviderConfig => p !== null);
}

/** 暴露给客户端的安全列表（不含凭证） */
export function getAvailableModels(): { id: string; label: string }[] {
  return getConfiguredProviders().map(({ id, label }) => ({ id, label }));
}

/** 按 id 解析 provider；未配置或未知则抛错 */
export function resolveProvider(id: string): ProviderConfig {
  const provider = getConfiguredProviders().find(p => p.id === id);
  if (!provider) {
    throw new Error(`Model "${id}" is not available`);
  }
  return provider;
}
