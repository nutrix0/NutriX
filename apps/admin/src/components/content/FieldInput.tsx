'use client';

import { useId } from 'react';
import type { Field } from '@/lib/content-spec';
import { getIn, localized, messagesFor, move, parseNumber, parseTags, type Doc } from '@/lib/paths';
import { humanize } from '@/lib/format';
import { IngredientPicker } from './IngredientPicker';

export interface FieldProps {
  field: Field;
  doc: Doc;
  base: string; // path prefix for nested lists, e.g. "servings.0"
  errors: readonly string[];
  onChange: (path: string, value: unknown) => void;
  readOnly?: boolean;
}

const join = (base: string, path: string) => (base ? `${base}.${path}` : path);

function Errors({ messages, id }: { messages: string[]; id: string }) {
  if (!messages.length) return null;
  return (
    <div id={id}>
      {messages.map((m) => (
        <p key={m} className="error-text">
          {m}
        </p>
      ))}
    </div>
  );
}

/** One input bound to a path in the document, with the API's messages for that path under it. */
export function FieldInput({ field, doc, base, errors, onChange, readOnly }: FieldProps) {
  const id = useId();
  const path = join(base, field.path);
  const value = getIn(doc, path);
  const msgs = messagesFor(errors, path);
  const errId = `${id}-err`;
  const invalid = msgs.length ? { 'aria-invalid': true as const, 'aria-describedby': errId } : {};
  const help = 'help' in field && field.help ? <span className="help">{field.help}</span> : null;

  switch (field.kind) {
    case 'text':
      return (
        <div className="field">
          <label htmlFor={id}>{field.label}</label>
          <input
            id={id}
            value={typeof value === 'string' ? value : ''}
            readOnly={readOnly}
            onChange={(e) => onChange(path, e.target.value === '' ? undefined : e.target.value)}
            {...invalid}
          />
          {help}
          <Errors messages={msgs} id={errId} />
        </div>
      );
    case 'number':
      return (
        <div className="field">
          <label htmlFor={id}>{field.label}</label>
          <input
            id={id}
            type="number"
            inputMode="decimal"
            step={field.step ?? 'any'}
            min={field.min}
            max={field.max}
            readOnly={readOnly}
            value={typeof value === 'number' ? String(value) : ''}
            onChange={(e) => onChange(path, parseNumber(e.target.value))}
            {...invalid}
          />
          {help}
          <Errors messages={msgs} id={errId} />
        </div>
      );
    case 'boolean':
      return (
        <div className="field">
          <label className="check" htmlFor={id}>
            <input
              id={id}
              type="checkbox"
              disabled={readOnly}
              checked={value === true}
              onChange={(e) => onChange(path, e.target.checked)}
            />
            {field.label}
          </label>
          {help}
          <Errors messages={msgs} id={errId} />
        </div>
      );
    case 'select':
      return (
        <div className="field">
          <label htmlFor={id}>{field.label}</label>
          <select
            id={id}
            disabled={readOnly}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => onChange(path, e.target.value || undefined)}
            {...invalid}
          >
            {field.optional || typeof value !== 'string' ? <option value="">—</option> : null}
            {field.options.map((o) => (
              <option key={o} value={o}>
                {humanize(o)}
              </option>
            ))}
          </select>
          {help}
          <Errors messages={msgs} id={errId} />
        </div>
      );
    case 'multi': {
      const set = new Set(Array.isArray(value) ? (value as string[]) : []);
      return (
        <fieldset className="fieldset wide" {...invalid}>
          <legend>{field.label}</legend>
          <div className="checks">
            {field.options.map((o) => (
              <label key={o} className="check">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={set.has(o)}
                  onChange={(e) => {
                    const next = new Set(set);
                    if (e.target.checked) next.add(o);
                    else next.delete(o);
                    onChange(
                      path,
                      field.options.filter((x) => next.has(x)),
                    );
                  }}
                />
                {humanize(o)}
              </label>
            ))}
          </div>
          {help}
          <Errors messages={msgs} id={errId} />
        </fieldset>
      );
    }
    case 'tags':
      return (
        <div className="field">
          <label htmlFor={id}>{field.label}</label>
          <TagsInput
            id={id}
            value={Array.isArray(value) ? (value as string[]) : []}
            readOnly={readOnly}
            onChange={(v) => onChange(path, v)}
            invalid={invalid}
          />
          {help}
          <Errors messages={msgs} id={errId} />
        </div>
      );
    case 'localized': {
      const v = (value ?? {}) as { en?: string; hi?: string };
      const Input = field.multiline ? 'textarea' : 'input';
      return (
        <fieldset className="fieldset wide">
          <legend>{field.label}</legend>
          <div className="pair">
            <div className="field">
              <label htmlFor={`${id}-en`}>
                English <span className="lang">en</span>
              </label>
              <Input
                id={`${id}-en`}
                lang="en"
                readOnly={readOnly}
                value={v.en ?? ''}
                onChange={(e) => onChange(path, localized(e.target.value, v.hi ?? ''))}
                {...invalid}
              />
            </div>
            <div className="field">
              <label htmlFor={`${id}-hi`}>
                Hindi <span className="lang">hi</span>
              </label>
              <Input
                id={`${id}-hi`}
                lang="hi"
                readOnly={readOnly}
                value={v.hi ?? ''}
                onChange={(e) => onChange(path, localized(v.en ?? '', e.target.value))}
              />
            </div>
          </div>
          {help}
          <Errors messages={msgs} id={errId} />
        </fieldset>
      );
    }
    case 'localizedList': {
      const list = (Array.isArray(value) ? value : []) as { en?: string; hi?: string }[];
      return (
        <fieldset className="fieldset wide">
          <legend>{field.label}</legend>
          <ol className="list-editor">
            {list.map((item, i) => (
              <li className="list-item" key={i}>
                <div className="item-head">
                  <strong>
                    {field.itemLabel} {i + 1}
                  </strong>
                  {readOnly ? null : (
                    <ListButtons
                      index={i}
                      length={list.length}
                      onMove={(to) => onChange(path, move(list, i, to))}
                      onRemove={() => onChange(`${path}.${i}`, undefined)}
                      label={`${field.itemLabel} ${i + 1}`}
                    />
                  )}
                </div>
                <div className="pair">
                  <textarea
                    aria-label={`${field.itemLabel} ${i + 1}, English`}
                    lang="en"
                    rows={2}
                    readOnly={readOnly}
                    value={item.en ?? ''}
                    onChange={(e) => onChange(`${path}.${i}`, localized(e.target.value, item.hi ?? ''))}
                  />
                  <textarea
                    aria-label={`${field.itemLabel} ${i + 1}, Hindi`}
                    lang="hi"
                    rows={2}
                    readOnly={readOnly}
                    value={item.hi ?? ''}
                    onChange={(e) => onChange(`${path}.${i}`, localized(item.en ?? '', e.target.value))}
                  />
                </div>
                <Errors
                  messages={messagesFor(errors, `${path}.${i}`).filter((m) => !msgs.includes(m))}
                  id={`${errId}-${i}`}
                />
              </li>
            ))}
          </ol>
          {readOnly ? null : (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onChange(path, [...list, { en: '' }])}
            >
              Add {field.itemLabel.toLowerCase()}
            </button>
          )}
          {help}
          <Errors messages={msgs} id={errId} />
        </fieldset>
      );
    }
    case 'list': {
      const list = (Array.isArray(value) ? value : []) as Doc[];
      return (
        <fieldset className="fieldset wide">
          <legend>{field.label}</legend>
          <ol className="list-editor">
            {list.map((_, i) => (
              <li className="list-item" key={i}>
                <div className="item-head">
                  <strong>
                    {field.itemLabel} {i + 1}
                  </strong>
                  {readOnly ? null : (
                    <ListButtons
                      index={i}
                      length={list.length}
                      onMove={(to) => onChange(path, move(list, i, to))}
                      onRemove={() => onChange(`${path}.${i}`, undefined)}
                      label={`${field.itemLabel} ${i + 1}`}
                    />
                  )}
                </div>
                <div className="form-grid">
                  {field.fields.map((f) => (
                    <FieldInput
                      key={f.path}
                      field={f}
                      doc={doc}
                      base={`${path}.${i}`}
                      errors={errors}
                      onChange={onChange}
                      readOnly={readOnly}
                    />
                  ))}
                </div>
              </li>
            ))}
          </ol>
          {readOnly ? null : (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onChange(path, [...list, structuredClone(field.newItem)])}
            >
              Add {field.itemLabel.toLowerCase()}
            </button>
          )}
          {help}
          <Errors messages={msgs} id={errId} />
        </fieldset>
      );
    }
    case 'ingredients':
      return (
        <fieldset className="fieldset wide">
          <legend>{field.label}</legend>
          <IngredientPicker
            value={(Array.isArray(value) ? value : []) as { food: string; grams: number; optional?: boolean }[]}
            onChange={(v) => onChange(path, v)}
            errors={errors}
            path={path}
            readOnly={readOnly}
          />
          {help}
          <Errors messages={msgs.filter((m) => !/^ingredients\.\d/.test(m))} id={errId} />
        </fieldset>
      );
  }
}

/** Comma-separated tags, kept as text while typing so a trailing comma isn't eaten. */
function TagsInput({
  id,
  value,
  onChange,
  readOnly,
  invalid,
}: {
  id: string;
  value: string[];
  onChange: (v: string[]) => void;
  readOnly?: boolean;
  invalid: object;
}) {
  return (
    <input
      id={id}
      readOnly={readOnly}
      defaultValue={value.join(', ')}
      key={value.join('|')}
      onBlur={(e) => {
        const next = parseTags(e.target.value);
        if (next.join('|') !== value.join('|')) onChange(next);
      }}
      {...invalid}
    />
  );
}

export function ListButtons({
  index,
  length,
  onMove,
  onRemove,
  label,
}: {
  index: number;
  length: number;
  onMove: (to: number) => void;
  onRemove: () => void;
  label: string;
}) {
  return (
    <span className="actions" style={{ gap: 4 }}>
      <button
        type="button"
        className="btn-ghost btn-sm"
        aria-label={`Move ${label} up`}
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
      >
        ↑
      </button>
      <button
        type="button"
        className="btn-ghost btn-sm"
        aria-label={`Move ${label} down`}
        disabled={index === length - 1}
        onClick={() => onMove(index + 1)}
      >
        ↓
      </button>
      <button type="button" className="btn-ghost btn-sm" aria-label={`Remove ${label}`} onClick={onRemove}>
        Remove
      </button>
    </span>
  );
}
