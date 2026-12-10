import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import {
  containsHazardousKeyword,
  containsUnsafeDisposalAdvice,
} from '../lib/kasaRules.ts';
import type { KasaAction } from '../types/taka.ts';
import type { UserRole } from '../lib/takaRules.ts';
import { buildKasaSystemPrompt } from './kasaPrompt.ts';
import {
  KASA_TOOL_DECLARATIONS,
  executeKasaTool,
  type KasaSessionProfile,
} from './kasaTools.ts';

export type LlmProviderName = 'gemini' | 'openai';

export interface LlmConfig {
  provider: LlmProviderName;
  apiKey: string;
  model: string;
}

export function resolveLlmConfig(): LlmConfig {
  const rawProvider = (process.env['LLM_PROVIDER'] || 'gemini').trim().toLowerCase();
  const provider: LlmProviderName = rawProvider === 'openai' ? 'openai' : 'gemini';
  const apiKey = (
    process.env['LLM_API_KEY'] ||
    (provider === 'gemini' ? process.env['GEMINI_API_KEY'] : '') ||
    ''
  ).trim();
  const defaultModel = provider === 'openai' ? 'gpt-4o-mini' : 'gemini-4-hydrogen';
  const model = (process.env['LLM_MODEL'] || defaultModel).trim();
  return { provider, apiKey, model };
}

export interface RunKasaChatInput {
  userMessage: string;
  history: Array<{ sender: 'user' | 'assistant'; content: string }>;
  profile: KasaSessionProfile | null;
  language: 'en' | 'lg';
  screen: string;
  onDelta: (text: string) => void;
  onAction: (action: KasaAction) => void;
}

export interface RunKasaChatResult {
  reply: string;
  action: KasaAction | null;
  answered: boolean;
  topic: string;
}

const LLM_TIMEOUT_MS = 18_000;

function isTransientLlmError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /\b(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|temporarily unavailable|ECONNRESET)\b/i.test(
    msg,
  );
}

export function formatFriendlyKasaError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (/API key|not configured|401|403/i.test(msg)) {
    return 'Kasa is unavailable right now due to configuration. Please tap WhatsApp Support below.';
  }
  if (/timed out/i.test(msg)) {
    return 'Kasa took too long to respond on this connection. Please tap Retry or use WhatsApp Support.';
  }
  if (isTransientLlmError(err)) {
    return 'Kasa is busy right now. Please tap Retry in a moment or message WhatsApp Support.';
  }
  return 'Kasa could not reply right now. Please tap Retry or message WhatsApp Support.';
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out. Please try again.`));
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function withTimeoutAndRetry<T>(
  fn: () => Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  try {
    return await withTimeout(fn(), ms, label);
  } catch (err) {
    if (!isTransientLlmError(err)) {
      throw err;
    }
    await new Promise((r) => setTimeout(r, 650));
    return withTimeout(fn(), ms, label);
  }
}

function finalizeSafeReply(rawReply: string, userMessage: string, language: 'en' | 'lg'): string {
  const trimmed = rawReply.trim();
  if (!trimmed) {
    return language === 'lg'
      ? 'Sisonye kubaako kye nzuula ku kino. Nyiga wansi okwogera ne ttiimu ku WhatsApp. [Luganda review]'
      : 'I could not find an answer for that. Tap the WhatsApp support link below for quick help.';
  }

  if (containsHazardousKeyword(userMessage) && containsUnsafeDisposalAdvice(trimmed)) {
    return language === 'lg'
      ? 'Ebintu eby’obulabe nga amanda g’amasannyalaze oba eddagala tebyokebwa era tebisuulibwa mu myala. Bitwale mu kifo ekikkirizibwa ekya KCCA oba NEMA. [Luganda review]'
      : 'Never burn or dump batteries, chemicals, medical waste, or e-waste. Seal them separately and take them to a licensed KCCA or NEMA hazardous waste facility.';
  }

  return trimmed;
}

async function runGeminiConversation(
  config: LlmConfig,
  input: RunKasaChatInput,
  systemInstruction: string,
): Promise<RunKasaChatResult> {
  const ai = new GoogleGenAI({
    apiKey: config.apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const contents: Content[] = [
    ...input.history.slice(-6).map((m) => ({
      role: m.sender === 'user' ? ('user' as const) : ('model' as const),
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: input.userMessage }] },
  ];

  let latestAction: KasaAction | null = null;
  let sortingMiss = false;
  let topicHint = containsHazardousKeyword(input.userMessage) ? 'hazardous' : 'general';
  let usedTools = false;

  // Resolve up to 3 tool-calling rounds cleanly using Gemini FunctionDeclaration
  for (let round = 0; round < 3; round += 1) {
    const turn = await withTimeoutAndRetry(
      () =>
        ai.models.generateContent({
          model: config.model,
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            tools: [{ functionDeclarations: KASA_TOOL_DECLARATIONS }],
          },
        }),
      LLM_TIMEOUT_MS,
      'Kasa assistant',
    );

    const calls = turn.functionCalls;
    const modelContent = turn.candidates?.[0]?.content;

    if (!calls || calls.length === 0) {
      const finalText = finalizeSafeReply(
        turn.text ?? '',
        input.userMessage,
        input.language,
      );
      const tokens = finalText.split(/(\s+)/);
      for (let i = 0; i < tokens.length; i += 3) {
        input.onDelta(tokens.slice(i, i + 3).join(''));
        await new Promise((r) => setTimeout(r, 12));
      }
      return {
        reply: finalText,
        action: latestAction,
        answered: !sortingMiss && finalText.length > 0,
        topic: topicHint,
      };
    }

    if (modelContent) {
      contents.push(modelContent);
    }

    const responseParts = [];
    for (const call of calls) {
      const outcome = await executeKasaTool(
        call.name ?? '',
        (call.args ?? {}) as Record<string, unknown>,
        { profile: input.profile, language: input.language },
      );
      if (outcome.action) {
        latestAction = outcome.action;
        input.onAction(outcome.action);
      }
      if (outcome.sortingMiss) sortingMiss = true;
      if (outcome.topicHint) topicHint = outcome.topicHint;

      responseParts.push({
        functionResponse: {
          id: call.id,
          name: call.name ?? 'tool',
          response: outcome.result,
        },
      });
    }

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  // Final streaming turn if all 3 rounds invoked tools
  const stream = await withTimeout(
    ai.models.generateContentStream({
      model: config.model,
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    }),
    LLM_TIMEOUT_MS,
    'Kasa streaming response',
  );

  let accumulated = '';
  for await (const chunk of stream) {
    const piece = chunk.text ?? '';
    if (piece) {
      accumulated += piece;
      input.onDelta(piece);
    }
  }
  const safe = finalizeSafeReply(accumulated, input.userMessage, input.language);
  return {
    reply: safe,
    action: latestAction,
    answered: !sortingMiss && safe.length > 0,
    topic: topicHint,
  };
}

async function runOpenAiConversation(
  config: LlmConfig,
  input: RunKasaChatInput,
  systemInstruction: string,
): Promise<RunKasaChatResult> {
  const baseUrl = (process.env['LLM_BASE_URL'] || 'https://api.openai.com/v1').replace(/\/$/, '');
  const tools = KASA_TOOL_DECLARATIONS.map((fn) => ({
    type: 'function',
    function: {
      name: fn.name,
      description: fn.description,
      parameters: fn.parameters,
    },
  }));

  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: systemInstruction },
    ...input.history.slice(-6).map((m) => ({ role: m.sender, content: m.content })),
    { role: 'user', content: input.userMessage },
  ];

  let latestAction: KasaAction | null = null;
  let sortingMiss = false;
  let topicHint = containsHazardousKeyword(input.userMessage) ? 'hazardous' : 'general';

  for (let round = 0; round < 3; round += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
    let data: {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };
    try {
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          tools,
          max_tokens: 260,
        }),
        signal: controller.signal,
      });
      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`LLM provider returned ${resp.status}: ${errText.slice(0, 120)}`);
      }
      data = (await resp.json()) as typeof data;
    } finally {
      clearTimeout(timer);
    }

    const msg = data.choices?.[0]?.message;
    const toolCalls = msg?.tool_calls;

    if (!toolCalls || toolCalls.length === 0) {
      const safe = finalizeSafeReply(msg?.content ?? '', input.userMessage, input.language);
      const words = safe.split(/(\s+)/);
      for (let i = 0; i < words.length; i += 4) {
        input.onDelta(words.slice(i, i + 4).join(''));
      }
      return {
        reply: safe,
        action: latestAction,
        answered: !sortingMiss && safe.length > 0,
        topic: topicHint,
      };
    }

    messages.push(msg as Record<string, unknown>);
    for (const tc of toolCalls) {
      let parsedArgs: Record<string, unknown> = {};
      try {
        parsedArgs = JSON.parse(tc.function.arguments || '{}') as Record<string, unknown>;
      } catch {
        parsedArgs = {};
      }
      const outcome = await executeKasaTool(tc.function.name, parsedArgs, {
        profile: input.profile,
        language: input.language,
      });
      if (outcome.action) {
        latestAction = outcome.action;
        input.onAction(outcome.action);
      }
      if (outcome.sortingMiss) sortingMiss = true;
      if (outcome.topicHint) topicHint = outcome.topicHint;

      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify(outcome.result),
      });
    }
  }

  return {
    reply: finalizeSafeReply('', input.userMessage, input.language),
    action: latestAction,
    answered: false,
    topic: topicHint,
  };
}

export async function runKasaAssistant(input: RunKasaChatInput): Promise<RunKasaChatResult> {
  const config = resolveLlmConfig();
  if (!config.apiKey) {
    throw new Error(
      'AI assistant key is not configured. Check GEMINI_API_KEY or LLM_API_KEY in Settings > Secrets.',
    );
  }

  const rawRole = input.profile?.role;
  const role: UserRole | 'guest' =
    rawRole === 'household' ||
    rawRole === 'collector' ||
    rawRole === 'recycler' ||
    rawRole === 'admin'
      ? rawRole
      : 'guest';

  const systemInstruction = buildKasaSystemPrompt({
    role,
    area: input.profile?.area ?? 'Kampala',
    language: input.language,
    signedIn: Boolean(input.profile),
    currentScreen: input.screen,
  });

  if (config.provider === 'openai') {
    return runOpenAiConversation(config, input, systemInstruction);
  }
  return runGeminiConversation(config, input, systemInstruction);
}
