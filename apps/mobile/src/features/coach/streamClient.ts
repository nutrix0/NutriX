/**
 * Sends a coach message and reads the reply as server-sent events (or one JSON reply). Pure of app
 * wiring: everything environment-specific comes in through `deps` so it can be tested with a fake fetch.
 */
import type { Problem } from '@nutrix/api';
import { SseParser, type SseEvent } from './sse';
import type { CoachProposal, CoachReply, CoachStreamEvent } from './types';

export interface StreamDeps {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  baseUrl: string;
  accessToken: () => string | null;
  /** Refreshes the session once; false when signed out. */
  refresh: () => Promise<boolean>;
  locale: () => string;
}

export interface SendOptions {
  conversationId: string;
  clientMessageId: string;
  idempotencyKey: string;
  content: string;
  signal?: AbortSignal;
  onEvent?: (e: CoachStreamEvent) => void;
  /** Ask for one JSON reply instead of a stream. */
  mode?: 'stream' | 'json';
}

/** A send failure with what the UI needs: HTTP status (0 = network), code and retry hints. */
export class CoachSendError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly retryable: boolean,
    readonly detail: string | null = null,
    readonly retryAfterSec: number | null = null,
    readonly quotaResetAt: string | null = null,
    readonly reason: string | null = null,
  ) {
    super(detail ?? code);
    this.name = 'CoachSendError';
  }
}

const isAbort = (err: unknown) => err instanceof Error && err.name === 'AbortError';

async function problemOf(res: Response): Promise<Problem | null> {
  try {
    return (await res.json()) as Problem;
  } catch {
    return null;
  }
}

async function errorFrom(res: Response): Promise<CoachSendError> {
  const problem = await problemOf(res);
  const retryAfter = Number(res.headers.get('Retry-After'));
  return new CoachSendError(
    res.status,
    problem?.code ?? `HTTP_${res.status}`,
    res.status === 429 || res.status === 503 || res.status >= 500 || res.status === 409,
    problem?.detail ?? null,
    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    res.headers.get('AI-Quota-Reset'),
  );
}

/** Maps a raw SSE event to a typed one; unknown events are ignored. */
export function toStreamEvent(ev: SseEvent): CoachStreamEvent | null {
  let payload: unknown;
  try {
    payload = JSON.parse(ev.data);
  } catch {
    return null;
  }
  const p = payload as Record<string, unknown>;
  switch (ev.event) {
    case 'delta':
      return typeof p.text === 'string' ? { type: 'delta', text: p.text } : null;
    case 'tool':
      return { type: 'tool', id: String(p.id ?? ''), name: String(p.name ?? ''), ok: p.ok !== false };
    case 'proposal':
      return { type: 'proposal', proposal: payload as CoachProposal };
    case 'done':
      return { type: 'done', reply: payload as CoachReply };
    case 'error':
      return {
        type: 'error',
        code: String(p.code ?? 'AI_UNAVAILABLE'),
        reason: typeof p.reason === 'string' ? p.reason : null,
        detail: typeof p.detail === 'string' ? p.detail : null,
        retryable: p.retryable !== false,
      };
    default:
      return null;
  }
}

async function readStream(res: Response, emit: (e: CoachStreamEvent) => void): Promise<CoachReply> {
  const parser = new SseParser();
  let reply: CoachReply | null = null;
  let failure: CoachSendError | null = null;
  const handle = (events: SseEvent[]) => {
    for (const raw of events) {
      const ev = toStreamEvent(raw);
      if (!ev) continue;
      emit(ev);
      if (ev.type === 'done') reply = ev.reply;
      if (ev.type === 'error')
        failure = new CoachSendError(200, ev.code, ev.retryable, ev.detail, null, null, ev.reason);
    }
  };
  const reader = res.body?.getReader?.();
  if (reader) {
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      handle(parser.push(decoder.decode(value, { stream: true })));
      if (reply || failure) break;
    }
    handle(parser.push(decoder.decode()));
  } else {
    // No streaming body (some environments): the whole stream arrives at once.
    handle(parser.push(await res.text()));
  }
  handle(parser.end());
  if (failure) throw failure;
  if (!reply) throw new CoachSendError(0, 'INTERRUPTED', true, null);
  return reply;
}

/** Sends the message; resolves to the stored reply. Throws CoachSendError (or AbortError). */
export async function sendCoachMessage(deps: StreamDeps, o: SendOptions): Promise<CoachReply> {
  const emit = o.onEvent ?? (() => undefined);
  const url = `${deps.baseUrl}/v1/coach/conversations/${encodeURIComponent(o.conversationId)}/messages`;
  const body = JSON.stringify({ clientMessageId: o.clientMessageId, content: o.content });

  const request = (accept: 'stream' | 'json') => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: accept === 'json' ? 'application/json' : 'text/event-stream',
      'Accept-Language': deps.locale(),
      'Idempotency-Key': o.idempotencyKey,
    };
    const token = deps.accessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    return deps.fetch(url, { method: 'POST', headers, body, signal: o.signal });
  };

  const attempt = async (accept: 'stream' | 'json'): Promise<CoachReply> => {
    let res = await request(accept);
    if (res.status === 401) {
      const problem = await problemOf(res.clone());
      if ((problem?.code === 'TOKEN_EXPIRED' || problem?.code === 'INVALID_TOKEN') && (await deps.refresh())) {
        res = await request(accept);
      }
    }
    if (!res.ok) throw await errorFrom(res);
    const type = res.headers.get('Content-Type') ?? '';
    if (type.includes('text/event-stream')) return readStream(res, emit);
    const reply = (await res.json()) as CoachReply;
    emit({ type: 'delta', text: reply.message.content });
    for (const proposal of reply.proposals) emit({ type: 'proposal', proposal });
    emit({ type: 'done', reply });
    return reply;
  };

  try {
    return await attempt(o.mode ?? 'stream');
  } catch (err) {
    if (isAbort(err) || err instanceof CoachSendError) throw err;
    // The request never got a response (or streaming isn't supported here): one JSON retry with the
    // same Idempotency-Key and clientMessageId is safe — the server replays instead of re-answering.
    if ((o.mode ?? 'stream') === 'stream') {
      try {
        return await attempt('json');
      } catch (retryErr) {
        if (isAbort(retryErr) || retryErr instanceof CoachSendError) throw retryErr;
      }
    }
    throw new CoachSendError(0, 'NETWORK_ERROR', true, null);
  }
}
