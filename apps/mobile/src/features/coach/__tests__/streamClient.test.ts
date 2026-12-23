import { CoachSendError, sendCoachMessage, type StreamDeps } from '../streamClient';
import type { CoachReply, CoachStreamEvent } from '../types';

const reply = (content: string): CoachReply =>
  ({
    userMessage: { id: 'u1', clientMessageId: 'c1', role: 'user', content: 'q' },
    message: { id: 'a1', clientMessageId: null, role: 'assistant', content, proposalIds: [] },
    proposals: [],
    safety: null,
    usage: null,
    quota: {
      feature: 'coach_chat',
      period: 'day',
      limit: 10,
      used: 1,
      remaining: 9,
      resetAt: '2026-12-24T00:00:00.000Z',
    },
    replayed: false,
  }) as unknown as CoachReply;

function streamResponse(chunks: string[], status = 200) {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
  return new Response(body, { status, headers: { 'Content-Type': 'text/event-stream' } });
}

const problem = (status: number, code: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ type: 't', title: 'x', status, code, detail: `d-${code}` }), {
    status,
    headers: { 'Content-Type': 'application/problem+json', ...headers },
  });

function deps(fetchImpl: StreamDeps['fetch'], over: Partial<StreamDeps> = {}): StreamDeps {
  return {
    fetch: fetchImpl,
    baseUrl: 'https://api.test',
    accessToken: () => 'A1',
    refresh: async () => true,
    locale: () => 'hi',
    ...over,
  };
}

const opts = {
  conversationId: 'conv1',
  clientMessageId: 'c1',
  idempotencyKey: 'coach-c1',
  content: 'Kal gym miss hua',
};

describe('sendCoachMessage', () => {
  it('streams deltas, tools and proposals, and resolves with the stored reply', async () => {
    const seen: RequestInit[] = [];
    const events: CoachStreamEvent[] = [];
    const done = JSON.stringify(reply('Koi baat nahi! Aaj halka workout karein.'));
    const res = await sendCoachMessage(
      deps(async (_url, init) => {
        seen.push(init);
        return streamResponse([
          ': hb\n\nevent: tool\ndata: {"id":"t1","name":"get_today","ok":true}\n\n',
          'event: delta\ndata: {"text":"Koi baat "}\n\nevent: del',
          'ta\ndata: {"text":"nahi!"}\n\n',
          `event: done\ndata: ${done}\n\n`,
        ]);
      }),
      { ...opts, onEvent: (e) => events.push(e) },
    );
    expect(res.message.content).toBe('Koi baat nahi! Aaj halka workout karein.');
    expect(events.map((e) => e.type)).toEqual(['tool', 'delta', 'delta', 'done']);
    const headers = seen[0]!.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer A1');
    expect(headers['Idempotency-Key']).toBe('coach-c1');
    expect(headers.Accept).toBe('text/event-stream');
    expect(headers['Accept-Language']).toBe('hi');
    expect(JSON.parse(seen[0]!.body as string)).toEqual({ clientMessageId: 'c1', content: 'Kal gym miss hua' });
  });

  it('throws a retryable error from an error event after the stream started', async () => {
    const err = await sendCoachMessage(
      deps(async () =>
        streamResponse([
          'event: delta\ndata: {"text":"Hm"}\n\n',
          'event: error\ndata: {"code":"AI_UNAVAILABLE","reason":"provider_error","detail":"x","retryable":true}\n\n',
        ]),
      ),
      opts,
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CoachSendError);
    expect(err).toMatchObject({ code: 'AI_UNAVAILABLE', retryable: true, reason: 'provider_error' });
  });

  it('reports an interrupted stream (no done event) as retryable', async () => {
    const err = await sendCoachMessage(
      deps(async () => streamResponse(['event: delta\ndata: {"text":"Hm"}\n\n'])),
      opts,
    ).catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 0, code: 'INTERRUPTED', retryable: true });
  });

  it('maps 503 / 429 with Retry-After and AI-Quota-Reset headers', async () => {
    const e503 = await sendCoachMessage(
      deps(async () => problem(503, 'AI_UNAVAILABLE', { 'Retry-After': '3600' })),
      opts,
    ).catch((e: unknown) => e);
    expect(e503).toMatchObject({ status: 503, code: 'AI_UNAVAILABLE', retryAfterSec: 3600 });
    const e429 = await sendCoachMessage(
      deps(async () =>
        problem(429, 'AI_QUOTA_EXCEEDED', { 'Retry-After': '60', 'AI-Quota-Reset': '2026-12-24T00:00:00.000Z' }),
      ),
      opts,
    ).catch((e: unknown) => e);
    expect(e429).toMatchObject({ status: 429, code: 'AI_QUOTA_EXCEEDED', quotaResetAt: '2026-12-24T00:00:00.000Z' });
  });

  it('refreshes an expired token once and retries', async () => {
    let calls = 0;
    let token = 'OLD';
    const res = await sendCoachMessage(
      deps(
        async (_u, init) => {
          calls += 1;
          const auth = (init.headers as Record<string, string>).Authorization;
          if (auth === 'Bearer OLD') return problem(401, 'TOKEN_EXPIRED');
          return new Response(JSON.stringify(reply('ok')), { headers: { 'Content-Type': 'application/json' } });
        },
        {
          accessToken: () => token,
          refresh: async () => {
            token = 'NEW';
            return true;
          },
        },
      ),
      opts,
    );
    expect(calls).toBe(2);
    expect(res.message.content).toBe('ok');
  });

  it('falls back to one JSON request (same Idempotency-Key) when the stream request fails', async () => {
    const accepts: string[] = [];
    const keys: string[] = [];
    const events: string[] = [];
    const res = await sendCoachMessage(
      deps(async (_u, init) => {
        const h = init.headers as Record<string, string>;
        accepts.push(h.Accept!);
        keys.push(h['Idempotency-Key']!);
        if (h.Accept === 'text/event-stream') throw new TypeError('streaming not supported');
        return new Response(JSON.stringify(reply('from json')), { headers: { 'Content-Type': 'application/json' } });
      }),
      { ...opts, onEvent: (e) => events.push(e.type) },
    );
    expect(accepts).toEqual(['text/event-stream', 'application/json']);
    expect(keys).toEqual(['coach-c1', 'coach-c1']);
    expect(res.message.content).toBe('from json');
    expect(events).toEqual(['delta', 'done']);
  });

  it('reports a network failure as status 0 and passes aborts through', async () => {
    const net = await sendCoachMessage(
      deps(async () => {
        throw new TypeError('Network request failed');
      }),
      opts,
    ).catch((e: unknown) => e);
    expect(net).toMatchObject({ status: 0, code: 'NETWORK_ERROR', retryable: true });

    const abortErr = Object.assign(new Error('aborted'), { name: 'AbortError' });
    const aborted = await sendCoachMessage(
      deps(async () => {
        throw abortErr;
      }),
      opts,
    ).catch((e: unknown) => e);
    expect(aborted).toBe(abortErr);
  });
});
