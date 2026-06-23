/**
 * OpenAI 兼容 /chat/completions 流式调用
 *
 * 解析 SSE（data: {...} / data: [DONE]），逐段产出文本增量，并在末尾返回 usage（若有）。
 */

import type { ProviderConfig } from './providers';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface TokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface StreamChunk {
  /** 文本增量；usage chunk 时为空串 */
  delta: string;
  /** 仅最终统计块携带 */
  usage?: TokenUsage;
}

// 推理模型（<think>）耗时较长，默认放宽到 120s
const DEFAULT_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS ?? 120000);

function parseUsage(raw: unknown): TokenUsage | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const u = raw as Record<string, unknown>;
  return {
    promptTokens: typeof u.prompt_tokens === 'number' ? u.prompt_tokens : undefined,
    completionTokens: typeof u.completion_tokens === 'number' ? u.completion_tokens : undefined,
    totalTokens: typeof u.total_tokens === 'number' ? u.total_tokens : undefined,
  };
}

/** buffer 末尾与 tag 前缀的最长重叠长度（用于检测被切断的标签）*/
function partialTailLen(buffer: string, tag: string): number {
  const max = Math.min(tag.length - 1, buffer.length);
  for (let k = max; k > 0; k--) {
    if (buffer.endsWith(tag.slice(0, k))) return k;
  }
  return 0;
}

/**
 * 流式安全地剔除推理模型（如 MiniMax M3）输出的 <think>…</think> 段落。
 * 标签可能被切分在多个增量里，故维护内部 buffer / inThink 状态。
 */
export function createThinkFilter(open = '<think>', close = '</think>') {
  let buffer = '';
  let inThink = false;

  return {
    feed(delta: string): string {
      buffer += delta;
      let output = '';
      // eslint-disable-next-line no-constant-condition
      while (true) {
        if (inThink) {
          const idx = buffer.indexOf(close);
          if (idx === -1) {
            buffer = buffer.slice(buffer.length - partialTailLen(buffer, close));
            break;
          }
          buffer = buffer.slice(idx + close.length);
          inThink = false;
          continue;
        }
        const idx = buffer.indexOf(open);
        if (idx === -1) {
          const safeLen = buffer.length - partialTailLen(buffer, open);
          output += buffer.slice(0, safeLen);
          buffer = buffer.slice(safeLen);
          break;
        }
        output += buffer.slice(0, idx);
        buffer = buffer.slice(idx + open.length);
        inThink = true;
      }
      return output;
    },
    /** 流结束时调用，吐出残留（未闭合的 think 段丢弃）*/
    flush(): string {
      if (inThink) return '';
      const rest = buffer;
      buffer = '';
      return rest;
    },
  };
}

/**
 * 收集完整一次对话（非流式语义）：复用流式接口累积全文、剔除 <think>。
 * 用于需要结构化（JSON）整体结果的场景，如校准问卷生成。
 */
export async function collectChat(
  provider: ProviderConfig,
  messages: ChatMessage[],
  opts?: { signal?: AbortSignal; maxTokens?: number },
): Promise<{ text: string; usage?: TokenUsage }> {
  const filter = createThinkFilter();
  let text = '';
  let usage: TokenUsage | undefined;
  for await (const chunk of streamChatCompletion(provider, messages, opts?.signal, opts?.maxTokens)) {
    if (chunk.delta) text += filter.feed(chunk.delta);
    if (chunk.usage) usage = chunk.usage;
  }
  text += filter.flush();
  return { text: text.trim(), usage };
}

/** 从模型输出里抽出 JSON（容忍 ```json 代码块包裹与前后说明文字）*/
export function extractJson<T = unknown>(text: string): T {
  let s = text.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const start = s.indexOf('{');
  const arrStart = s.indexOf('[');
  const begin = arrStart >= 0 && (start < 0 || arrStart < start) ? arrStart : start;
  if (begin < 0) throw new Error('No JSON found in model output');
  const end = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
  return JSON.parse(s.slice(begin, end + 1)) as T;
}

/** 把一行 SSE data 负载解析成 StreamChunk；无内容返回 null */
export function parseSseData(payload: string): StreamChunk | null {
  if (payload === '[DONE]') return null;
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return null;
  }
  const choices = json.choices as Array<{ delta?: { content?: string } }> | undefined;
  const delta = choices?.[0]?.delta?.content ?? '';
  const usage = parseUsage(json.usage);
  if (!delta && !usage) return null;
  return { delta, usage };
}

/**
 * 发起流式对话，返回文本增量的异步迭代器。
 * 调用方可传入 AbortSignal 以支持中断。
 */
export async function* streamChatCompletion(
  provider: ProviderConfig,
  messages: ChatMessage[],
  signal?: AbortSignal,
  maxTokensOverride?: number,
): AsyncGenerator<StreamChunk> {
  const timeout = AbortSignal.timeout(DEFAULT_TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  const response = await fetch(`${provider.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({
      model: provider.model,
      messages,
      stream: true,
      stream_options: { include_usage: true },
      max_tokens: maxTokensOverride ?? provider.maxTokens,
    }),
    signal: combined,
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => '');
    throw new Error(`AI upstream error ${response.status}: ${detail.slice(0, 300)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? ''; // 末行可能不完整，留到下一轮
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const chunk = parseSseData(trimmed.slice(5).trim());
      if (chunk) yield chunk;
    }
  }
}
