/**
 * Minimal server-sent events parser (https://html.spec.whatwg.org/multipage/server-sent-events.html).
 * Feed it text chunks as they arrive; it returns the complete events so far. Handles events split
 * across chunks, multi-line `data:`, CRLF/CR/LF line endings and `:` heartbeat comments.
 */
export interface SseEvent {
  event: string;
  data: string;
  id?: string;
}

export class SseParser {
  private buffer = '';
  private eventName = '';
  private dataLines: string[] = [];
  private lastId: string | undefined;
  /** A trailing CR may be the first half of a CRLF split across chunks. */
  private pendingCr = false;

  push(chunk: string): SseEvent[] {
    let text = chunk;
    // A CR ending the previous chunk already ended its line; skip the LF that completes the CRLF.
    if (this.pendingCr && text.startsWith('\n')) text = text.slice(1);
    this.pendingCr = text.endsWith('\r');
    this.buffer += text.replace(/\r\n?/g, '\n');
    const out: SseEvent[] = [];
    let nl = this.buffer.indexOf('\n');
    while (nl !== -1) {
      const line = this.buffer.slice(0, nl);
      this.buffer = this.buffer.slice(nl + 1);
      const ev = this.line(line);
      if (ev) out.push(ev);
      nl = this.buffer.indexOf('\n');
    }
    return out;
  }

  /** Flushes a final event that wasn't followed by a blank line (stream ended). */
  end(): SseEvent[] {
    const out: SseEvent[] = [];
    if (this.buffer) {
      const ev = this.line(this.buffer);
      this.buffer = '';
      if (ev) out.push(ev);
    }
    const last = this.dispatch();
    if (last) out.push(last);
    return out;
  }

  private line(line: string): SseEvent | null {
    if (line === '') return this.dispatch();
    if (line.startsWith(':')) return null;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') this.eventName = value;
    else if (field === 'data') this.dataLines.push(value);
    else if (field === 'id' && !value.includes('\0')) this.lastId = value;
    return null;
  }

  private dispatch(): SseEvent | null {
    if (this.dataLines.length === 0) {
      this.eventName = '';
      return null;
    }
    const ev: SseEvent = { event: this.eventName || 'message', data: this.dataLines.join('\n') };
    if (this.lastId !== undefined) ev.id = this.lastId;
    this.eventName = '';
    this.dataLines = [];
    return ev;
  }
}
