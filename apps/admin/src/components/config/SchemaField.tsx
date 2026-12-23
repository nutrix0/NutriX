'use client';

import { useId, useState } from 'react';
import { humanize } from '@/lib/format';
import { blankFor, childPath, getAt, kindOf, nullableInner, type JsonSchema } from '@/lib/schema-form';

interface Props {
  schema: JsonSchema;
  root: unknown;
  path: string[];
  label: string;
  onChange: (path: string[], value: unknown) => void;
  errors: string[];
  readOnly?: boolean;
}

const dotted = (p: readonly string[]) => p.join('.') || 'value';
const own = (errors: string[], path: string[]) =>
  errors.filter((e) => e.startsWith(`${dotted(path)}: `)).map((e) => e.slice(dotted(path).length + 2));

/** One widget for a JSON Schema node; objects, records and lists recurse. */
export function SchemaField({ schema, root, path, label, onChange, errors, readOnly }: Props) {
  const id = useId();
  const value = getAt(root, path);
  const kind = kindOf(schema);
  const msgs = own(errors, path);
  const err = msgs.length ? (
    <div>
      {msgs.map((m) => (
        <p className="error-text" key={m}>
          {m}
        </p>
      ))}
    </div>
  ) : null;
  const help = schema.description ? <span className="help">{schema.description}</span> : null;
  const invalid = msgs.length ? { 'aria-invalid': true as const } : {};

  switch (kind) {
    case 'boolean':
      return (
        <div className="field">
          <label className="check">
            <input
              type="checkbox"
              disabled={readOnly}
              checked={value === true}
              onChange={(e) => onChange(path, e.target.checked)}
            />
            {label}
          </label>
          {help}
          {err}
        </div>
      );
    case 'integer':
    case 'number':
      return (
        <div className="field">
          <label htmlFor={id}>{label}</label>
          <input
            id={id}
            type="number"
            readOnly={readOnly}
            step={kind === 'integer' ? 1 : 'any'}
            min={schema.minimum}
            max={schema.maximum}
            value={typeof value === 'number' ? value : ''}
            onChange={(e) => onChange(path, e.target.value === '' ? undefined : Number(e.target.value))}
            {...invalid}
          />
          <span className="help">
            {[
              schema.minimum !== undefined ? `min ${schema.minimum}` : '',
              schema.maximum !== undefined ? `max ${schema.maximum}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
            {schema.description ? ` ${schema.description}` : ''}
          </span>
          {err}
        </div>
      );
    case 'string':
      return (
        <div className="field">
          <label htmlFor={id}>{label}</label>
          <input
            id={id}
            readOnly={readOnly}
            value={typeof value === 'string' ? value : ''}
            maxLength={schema.maxLength}
            onChange={(e) => onChange(path, e.target.value)}
            {...invalid}
          />
          {help}
          {err}
        </div>
      );
    case 'enum':
      return (
        <div className="field">
          <label htmlFor={id}>{label}</label>
          <select
            id={id}
            disabled={readOnly}
            value={String(value ?? '')}
            onChange={(e) =>
              onChange(
                path,
                schema.enum!.find((o) => String(o) === e.target.value),
              )
            }
            {...invalid}
          >
            {schema.enum!.map((o) => (
              <option key={String(o)} value={String(o)}>
                {humanize(String(o))}
              </option>
            ))}
          </select>
          {help}
          {err}
        </div>
      );
    case 'nullable': {
      const inner = nullableInner(schema)!;
      const isNull = value === null || value === undefined;
      if (kindOf(inner) === 'enum') {
        return (
          <div className="field">
            <label htmlFor={id}>{label}</label>
            <select
              id={id}
              disabled={readOnly}
              value={isNull ? '' : String(value)}
              onChange={(e) =>
                onChange(path, e.target.value === '' ? null : inner.enum!.find((o) => String(o) === e.target.value))
              }
            >
              <option value="">None</option>
              {inner.enum!.map((o) => (
                <option key={String(o)} value={String(o)}>
                  {humanize(String(o))}
                </option>
              ))}
            </select>
            {help}
            {err}
          </div>
        );
      }
      return (
        <fieldset className="fieldset wide">
          <legend>{label}</legend>
          <label className="check">
            <input
              type="checkbox"
              disabled={readOnly}
              checked={!isNull}
              onChange={(e) => onChange(path, e.target.checked ? blankFor(inner) : null)}
            />
            Set a value
          </label>
          {!isNull ? (
            <SchemaField
              schema={inner}
              root={root}
              path={path}
              label={label}
              onChange={onChange}
              errors={errors}
              readOnly={readOnly}
            />
          ) : null}
          {err}
        </fieldset>
      );
    }
    case 'object':
      return (
        <fieldset className="fieldset wide">
          <legend>{label}</legend>
          {help}
          <div className="form-grid">
            {Object.entries(schema.properties!).map(([k, sub]) => (
              <SchemaField
                key={k}
                schema={sub}
                root={root}
                path={childPath(path, k)}
                label={humanize(k)}
                onChange={onChange}
                errors={errors}
                readOnly={readOnly}
              />
            ))}
          </div>
          {err}
        </fieldset>
      );
    case 'record':
      return <RecordField {...{ schema, root, path, label, onChange, errors, readOnly }} />;
    case 'array': {
      const list = Array.isArray(value) ? value : [];
      return (
        <fieldset className="fieldset wide">
          <legend>{label}</legend>
          <ol className="list-editor">
            {list.map((_, i) => (
              <li className="list-item" key={i}>
                <div className="item-head">
                  <strong>
                    {label} {i + 1}
                  </strong>
                  {readOnly ? null : (
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => onChange(childPath(path, i), undefined)}
                      aria-label={`Remove ${label} ${i + 1}`}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <SchemaField
                  schema={schema.items!}
                  root={root}
                  path={childPath(path, i)}
                  label={`${label} ${i + 1}`}
                  onChange={onChange}
                  errors={errors}
                  readOnly={readOnly}
                />
              </li>
            ))}
          </ol>
          {readOnly || (schema.maxItems !== undefined && list.length >= schema.maxItems) ? null : (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onChange(path, [...list, blankFor(schema.items)])}
            >
              Add
            </button>
          )}
          {list.length === 0 ? <p className="muted small">None.</p> : null}
          {err}
        </fieldset>
      );
    }
    default:
      return <RawJson {...{ root, path, label, onChange, readOnly }} />;
  }
}

/** A map with free keys (feature flags, model prices). */
function RecordField({ schema, root, path, label, onChange, errors, readOnly }: Props) {
  const id = useId();
  const [newKey, setNewKey] = useState('');
  const value = (getAt(root, path) ?? {}) as Record<string, unknown>;
  const sub = schema.additionalProperties as JsonSchema;
  const keys = Object.keys(value).sort();
  const pattern = schema.propertyNames?.pattern;
  const keyOk = newKey && !(newKey in value) && (!pattern || new RegExp(pattern).test(newKey));
  return (
    <fieldset className="fieldset wide">
      <legend>{label}</legend>
      {keys.length === 0 ? <p className="muted small">None set.</p> : null}
      <div className={kindOf(sub) === 'boolean' ? 'checks' : 'stack-sm'}>
        {keys.map((k) => (
          <div key={k} className={kindOf(sub) === 'boolean' ? '' : 'list-item'}>
            <div className="item-head">
              {kindOf(sub) === 'boolean' ? null : <strong className="mono">{k}</strong>}
              {readOnly ? null : (
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  aria-label={`Remove ${k}`}
                  onClick={() => onChange(childPath(path, k), undefined)}
                >
                  ×
                </button>
              )}
            </div>
            <SchemaField
              schema={sub}
              root={root}
              path={childPath(path, k)}
              label={kindOf(sub) === 'boolean' ? k : humanize(k)}
              onChange={onChange}
              errors={errors}
              readOnly={readOnly}
            />
          </div>
        ))}
      </div>
      {readOnly ? null : (
        <div className="actions" style={{ marginTop: 8 }}>
          <label htmlFor={id} className="sr-only">
            New entry name
          </label>
          <input
            id={id}
            className="mono"
            placeholder="new name"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value.trim())}
          />
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={!keyOk}
            onClick={() => {
              onChange(childPath(path, newKey), blankFor(sub));
              setNewKey('');
            }}
          >
            Add
          </button>
          {newKey && !keyOk ? (
            <span className="error-text">{newKey in value ? 'Already there' : 'Not a valid name'}</span>
          ) : null}
        </div>
      )}
    </fieldset>
  );
}

function RawJson({ root, path, label, onChange, readOnly }: Omit<Props, 'schema' | 'errors'>) {
  const id = useId();
  const [text, setText] = useState(() => JSON.stringify(getAt(root, path) ?? null, null, 2));
  const [bad, setBad] = useState(false);
  return (
    <div className="field wide">
      <label htmlFor={id}>{label} (JSON)</label>
      <textarea
        id={id}
        className="mono"
        rows={8}
        readOnly={readOnly}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          try {
            onChange(path, JSON.parse(e.target.value));
            setBad(false);
          } catch {
            setBad(true);
          }
        }}
      />
      {bad ? <p className="error-text">Not valid JSON yet.</p> : null}
    </div>
  );
}
