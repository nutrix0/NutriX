import { createHmac } from 'node:crypto';

const STEP_MS = 30_000;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Decode(input: string): Buffer {
  const clean = input.replace(/=+$/, '').replace(/\s+/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error(`invalid base32 character ${ch}`);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** RFC 4226 HOTP, 6 digits, SHA-1 (what authenticator apps use for TOTP). */
export function hotp(secret: Buffer, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac('sha1', secret).update(msg).digest();
  const offset = mac[mac.length - 1]! & 0x0f;
  const bin = (mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return bin.toString().padStart(6, '0');
}

/**
 * An authenticator for one staff secret. The server accepts the current step ±1 and never the
 * same step twice, so each call returns the next unused step's code, waiting only when all three
 * acceptable steps have been used.
 */
export class Authenticator {
  private lastStep = -Infinity;
  constructor(private readonly secret: Buffer) {}

  static fromBase32(secret: string) {
    return new Authenticator(base32Decode(secret));
  }

  async code(): Promise<string> {
    for (;;) {
      const now = Math.floor(Date.now() / STEP_MS);
      // Leave a margin at the edges: skip a "next" step whose window opens in under 2 s on
      // the server's side and a "previous" step about to expire.
      const msIntoStep = Date.now() % STEP_MS;
      const earliest = msIntoStep > STEP_MS - 3_000 ? now : now - 1;
      const step = Math.max(this.lastStep + 1, earliest);
      if (step <= now + 1) {
        this.lastStep = step;
        return hotp(this.secret, step);
      }
      await new Promise((r) => setTimeout(r, STEP_MS - msIntoStep + 500));
    }
  }
}
