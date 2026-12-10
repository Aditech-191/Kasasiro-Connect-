import { auth } from './firebase';

// In-memory Bearer token only (never written to localStorage/sessionStorage)
let memoryDemoToken: string | null = null;

export function setMemoryDemoToken(token: string | null): void {
  memoryDemoToken = token;
}

export function getMemoryDemoToken(): string | null {
  return memoryDemoToken;
}

async function resolveBearerToken(): Promise<string | null> {
  if (memoryDemoToken) {
    return memoryDemoToken;
  }
  await auth.authStateReady();
  const user = auth.currentUser;
  if (user) {
    return user.getIdToken();
  }
  return null;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await resolveBearerToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, { ...options, headers });
  const text = await response.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${response.status})`;
    throw new Error(errMsg);
  }

  return data as T;
}

export interface KasaStreamDonePayload {
  reply: string;
  language: 'en' | 'lg';
  action: { screen: string; label: string } | null;
  answered: boolean;
  fallbackWhatsappUrl: string | null;
}

export async function streamKasaChat(
  body: { message: string; language: 'en' | 'lg'; screen: string },
  handlers: {
    onMeta?: (meta: { sessionId: number | null }) => void;
    onDelta: (text: string) => void;
    onAction: (action: { screen: string; label: string }) => void;
    onDone: (payload: KasaStreamDonePayload) => void;
    onError: (err: { error: string; retryable?: boolean; whatsappUrl?: string }) => void;
  },
  signal?: AbortSignal,
): Promise<void> {
  const token = await resolveBearerToken();
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok || !response.body) {
    let errMsg = `Unable to reach Kasa (${response.status}).`;
    try {
      const json = (await response.json()) as { error?: string };
      if (json?.error) errMsg = json.error;
    } catch {
      // ignore non-json error body
    }
    handlers.onError({ error: errMsg, retryable: true });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length === 0) return;
    try {
      const parsed = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
      if (eventName === 'meta') {
        handlers.onMeta?.({ sessionId: (parsed.sessionId as number | null) ?? null });
      } else if (eventName === 'delta') {
        handlers.onDelta(String(parsed.text ?? ''));
      } else if (eventName === 'action') {
        handlers.onAction({
          screen: String(parsed.screen ?? 'pickups'),
          label: String(parsed.label ?? 'Open screen'),
        });
      } else if (eventName === 'done') {
        handlers.onDone(parsed as unknown as KasaStreamDonePayload);
      } else if (eventName === 'error') {
        handlers.onError({
          error: String(parsed.error ?? 'Kasa encountered an error.'),
          retryable: Boolean(parsed.retryable ?? true),
          whatsappUrl: typeof parsed.whatsappUrl === 'string' ? parsed.whatsappUrl : undefined,
        });
      }
    } catch {
      // Ignore malformed SSE chunk
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx = buffer.indexOf('\n\n');
    while (idx !== -1) {
      const block = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 2);
      if (block) dispatchBlock(block);
      idx = buffer.indexOf('\n\n');
    }
  }

  const trailing = buffer.trim();
  if (trailing) {
    dispatchBlock(trailing);
  }
}
