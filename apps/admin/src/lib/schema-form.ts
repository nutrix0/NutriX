/**
 * Maps the JSON Schema the API sends for each config key (generated from its zod schema) onto form
 * widgets, and back. Pure, so it's unit-tested; the API validates the value again on save.
 */
export type JsonSchema = {
  type?: string | string[];
  enum?: unknown[];
  const?: unknown;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean | JsonSchema;
  propertyNames?: JsonSchema;
  items?: JsonSchema;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minLength?: number;
  maxLength?: number;
  maxItems?: number;
  pattern?: string;
  description?: string;
  default?: unknown;
};

export type Kind =
  'boolean' | 'integer' | 'number' | 'string' | 'enum' | 'object' | 'record' | 'array' | 'nullable' | 'unknown';

const isNull = (s: JsonSchema) => s.type === 'null' || (s.const === null && !s.type);

/** The non-null branch of `X | null`, or null when the schema isn't nullable. */
export function nullableInner(s: JsonSchema): JsonSchema | null {
  const branches = s.anyOf ?? s.oneOf;
  if (branches && branches.length === 2 && branches.some(isNull)) return branches.find((b) => !isNull(b)) ?? null;
  if (Array.isArray(s.type) && s.type.includes('null') && s.type.length === 2) {
    const rest = { ...s, type: s.type.find((t) => t !== 'null') };
    if (rest.enum) rest.enum = rest.enum.filter((e) => e !== null);
    return rest;
  }
  if (s.enum && s.enum.includes(null) && s.enum.length > 1) return { ...s, enum: s.enum.filter((e) => e !== null) };
  return null;
}

export function kindOf(s: JsonSchema | undefined): Kind {
  if (!s) return 'unknown';
  if (nullableInner(s)) return 'nullable';
  if (s.enum) return 'enum';
  const t = Array.isArray(s.type) ? s.type[0] : s.type;
  switch (t) {
    case 'boolean':
      return 'boolean';
    case 'integer':
      return 'integer';
    case 'number':
      return 'number';
    case 'string':
      return 'string';
    case 'array':
      return s.items ? 'array' : 'unknown';
    case 'object':
      if (s.properties && Object.keys(s.properties).length) return 'object';
      if (s.additionalProperties && typeof s.additionalProperties === 'object') return 'record';
      return 'unknown';
    default:
      return 'unknown';
  }
}

/** A starting value for a new record entry or list item. */
export function blankFor(s: JsonSchema | undefined): unknown {
  if (!s) return null;
  if (s.default !== undefined) return s.default;
  switch (kindOf(s)) {
    case 'boolean':
      return false;
    case 'integer':
    case 'number':
      return s.minimum ?? 0;
    case 'string':
      return '';
    case 'enum':
      return s.enum?.[0] ?? null;
    case 'nullable':
      return null;
    case 'array':
      return [];
    case 'record':
      return {};
    case 'object': {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(s.properties ?? {})) if (s.required?.includes(k)) out[k] = blankFor(v);
      return out;
    }
    default:
      return null;
  }
}

/** Quick checks before sending (min/max, integers, patterns, lengths, required keys). Paths are dotted. */
export function check(s: JsonSchema | undefined, value: unknown, path = ''): string[] {
  if (!s) return [];
  const at = (msg: string) => `${path || 'value'}: ${msg}`;
  const kind = kindOf(s);
  switch (kind) {
    case 'nullable':
      return value === null ? [] : check(nullableInner(s)!, value, path);
    case 'boolean':
      return typeof value === 'boolean' ? [] : [at('choose yes or no')];
    case 'integer':
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return [at('enter a number')];
      const out: string[] = [];
      if (kind === 'integer' && !Number.isInteger(value)) out.push(at('a whole number'));
      if (s.minimum !== undefined && value < s.minimum) out.push(at(`at least ${s.minimum}`));
      if (s.exclusiveMinimum !== undefined && value <= s.exclusiveMinimum)
        out.push(at(`more than ${s.exclusiveMinimum}`));
      if (s.maximum !== undefined && value > s.maximum) out.push(at(`at most ${s.maximum}`));
      return out;
    }
    case 'string': {
      if (typeof value !== 'string') return [at('enter text')];
      const out: string[] = [];
      if (s.minLength !== undefined && value.length < s.minLength)
        out.push(at(s.minLength === 1 ? 'required' : `at least ${s.minLength} characters`));
      if (s.maxLength !== undefined && value.length > s.maxLength) out.push(at(`at most ${s.maxLength} characters`));
      if (s.pattern && !new RegExp(s.pattern).test(value)) out.push(at('not in the expected format'));
      return out;
    }
    case 'enum':
      return s.enum!.includes(value) ? [] : [at('choose one of the options')];
    case 'array': {
      if (!Array.isArray(value)) return [at('expected a list')];
      const out = value.flatMap((v, i) => check(s.items, v, path ? `${path}.${i}` : String(i)));
      if (s.maxItems !== undefined && value.length > s.maxItems) out.unshift(at(`at most ${s.maxItems} items`));
      return out;
    }
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return [at('expected an object')];
      const v = value as Record<string, unknown>;
      const out: string[] = [];
      for (const [k, sub] of Object.entries(s.properties ?? {})) {
        const p = path ? `${path}.${k}` : k;
        if (v[k] === undefined) {
          if (s.required?.includes(k)) out.push(`${p}: required`);
        } else out.push(...check(sub, v[k], p));
      }
      return out;
    }
    case 'record': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return [at('expected an object')];
      const out: string[] = [];
      const keyPattern = s.propertyNames?.pattern ? new RegExp(s.propertyNames.pattern) : null;
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        const p = path ? `${path}.${k}` : k;
        if (keyPattern && !keyPattern.test(k)) out.push(`${p}: name not in the expected format`);
        out.push(...check(s.additionalProperties as JsonSchema, v, p));
      }
      return out;
    }
    default:
      return [];
  }
}

/** Splits a JSON-ish dotted path into parts (record keys may contain dots, so we work with arrays). */
export const childPath = (path: readonly string[], key: string | number) => [...path, String(key)];

/** Immutable set by an array path (keys may contain dots, as feature flags do). */
export function setAt(root: unknown, path: readonly string[], value: unknown): unknown {
  if (path.length === 0) return value;
  const [head, ...rest] = path;
  if (Array.isArray(root)) {
    const i = Number(head);
    const copy = root.slice();
    if (rest.length === 0 && value === undefined) copy.splice(i, 1);
    else copy[i] = setAt(copy[i], rest, value);
    return copy;
  }
  const obj = root && typeof root === 'object' ? { ...(root as Record<string, unknown>) } : {};
  if (rest.length === 0 && value === undefined) delete obj[head!];
  else obj[head!] = setAt(obj[head!], rest, value);
  return obj;
}

export function getAt(root: unknown, path: readonly string[]): unknown {
  let cur = root;
  for (const p of path) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}
