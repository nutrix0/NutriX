import { SseParser } from '../sse';

describe('SseParser', () => {
  it('parses complete events', () => {
    const p = new SseParser();
    expect(p.push('event: delta\ndata: {"text":"Hi"}\n\n')).toEqual([{ event: 'delta', data: '{"text":"Hi"}' }]);
  });

  it('handles events split across chunk boundaries', () => {
    const p = new SseParser();
    const text = 'event: delta\ndata: {"text":"Na"}\n\nevent: delta\ndata: {"text":"maste"}\n\n';
    const out = [];
    for (const ch of text) out.push(...p.push(ch));
    expect(out.map((e) => JSON.parse(e.data).text)).toEqual(['Na', 'maste']);
  });

  it('joins multi-line data and ignores comments and unknown fields', () => {
    const p = new SseParser();
    const out = p.push(': heartbeat\nevent: done\ndata: line one\ndata: line two\nretry: 1000\nid: 7\n\n');
    expect(out).toEqual([{ event: 'done', data: 'line one\nline two', id: '7' }]);
  });

  it('accepts CRLF and lone CR line endings, including a CRLF split between chunks', () => {
    const p = new SseParser();
    const out = [
      ...p.push('event: tool\r'),
      ...p.push('\ndata: {"name":"get_today"}\r\n\r\n'),
      ...p.push('data: x\r\r'),
    ];
    expect(out).toEqual([
      { event: 'tool', data: '{"name":"get_today"}' },
      { event: 'message', data: 'x' },
    ]);
  });

  it('strips one leading space only, and flushes a final event without a blank line on end()', () => {
    const p = new SseParser();
    expect(p.push('data:  two spaces\n')).toEqual([]);
    expect(p.end()).toEqual([{ event: 'message', data: ' two spaces' }]);
  });

  it('drops an event with no data', () => {
    const p = new SseParser();
    expect(p.push('event: ping\n\n')).toEqual([]);
  });
});
