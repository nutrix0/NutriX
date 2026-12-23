/**
 * Small immutable helpers for the content editor: the form edits one JSON document by dotted paths
 * (`servings.0.grams`), and fields the form doesn't know about are carried through untouched.
 */
export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Doc = Record<string, unknown>;

const parts = (path: string) => (path === '' ? [] : path.split('.'));
const isIndex = (p: string) => /^\d+$/.test(p);

export function getIn(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const p of parts(path)) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

/** Returns a copy with `path` set to `value`; `undefined` removes the key (or array slot). */
export function setIn<T>(obj: T, path: string, value: unknown): T {
  const [head, ...rest] = parts(path);
  if (head === undefined) return value as T;
  const container: unknown = obj ?? (isIndex(head) ? [] : {});
  if (Array.isArray(container)) {
    const copy = [...container];
    const i = Number(head);
    const next = rest.length ? setIn(copy[i], rest.join('.'), value) : value;
    if (next === undefined) copy.splice(i, 1);
    else copy[i] = next;
    return copy as T;
  }
  const copy = { ...(container as Record<string, unknown>) };
  const next = rest.length ? setIn(copy[head], rest.join('.'), value) : value;
  if (next === undefined) delete copy[head];
  else copy[head] = next;
  return copy as T;
}

/** Comma-separated text → trimmed, non-empty, de-duplicated strings. */
export const parseTags = (text: string): string[] => [
  ...new Set(
    text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  ),
];

/** Number input text → number, or undefined when blank or not a number. */
export function parseNumber(text: string): number | undefined {
  if (text.trim() === '') return undefined;
  const n = Number(text);
  return Number.isFinite(n) ? n : undefined;
}

/** `{en, hi}` with an empty Hindi text dropped (the API treats a missing `hi` as "not translated"). */
export function localized(en: string, hi: string): { en: string; hi?: string } {
  return hi.trim() ? { en, hi } : { en };
}

/** Moves an array item (for reordering steps and servings). */
export function move<T>(list: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return [...list];
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item as T);
  return copy;
}

/** Validation messages that mention a field path ("servings.0.grams: must be > 0"), for inline display. */
export function messagesFor(errors: readonly string[], path: string): string[] {
  return errors.filter((e) => {
    const colon = e.indexOf(':');
    const where = colon > 0 ? e.slice(0, colon).trim() : '';
    return where === path || where.startsWith(`${path}.`) || where.startsWith(`${path}[`);
  });
}
