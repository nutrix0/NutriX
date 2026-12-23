'use client';

import { useMemo, useState } from 'react';
import { saveConfig } from '@/actions/config';
import { AdminForm, ReasonField, Submit } from '@/components/AdminForm';
import { check, setAt, type JsonSchema } from '@/lib/schema-form';
import { SchemaField } from './SchemaField';

/** A typed form for one config key, built from the schema the API sends. Saving needs step-up. */
export function ConfigForm({
  configKey,
  schema,
  value,
  version,
  label,
  readOnly,
  compact,
}: {
  configKey: string;
  schema: JsonSchema;
  value: unknown;
  version: number;
  label: string;
  readOnly?: boolean;
  compact?: boolean;
}) {
  const [current, setCurrent] = useState<unknown>(value);
  const [touched, setTouched] = useState(false);
  const errors = useMemo(() => check(schema, current), [schema, current]);
  const changed = JSON.stringify(current) !== JSON.stringify(value);
  const onChange = (path: string[], v: unknown) => {
    setCurrent((c: unknown) => setAt(c, path, v));
    setTouched(true);
  };
  const field = (
    <SchemaField
      schema={schema}
      root={current}
      path={[]}
      label={label}
      onChange={onChange}
      errors={touched ? errors : []}
      readOnly={readOnly}
    />
  );
  if (readOnly) return field;
  return (
    <AdminForm
      action={saveConfig.bind(null, configKey, version)}
      className="stack-sm"
      confirm={compact ? `Change ${configKey}?` : undefined}
    >
      {field}
      <input type="hidden" name="value" value={JSON.stringify(current ?? null)} />
      {changed ? (
        <>
          {errors.length ? (
            <div className="notice warning">
              Fix {errors.length} field{errors.length === 1 ? '' : 's'} before saving.
            </div>
          ) : null}
          <ReasonField id="reason" />
          <div className="actions">
            <Submit>Save (needs a fresh code)</Submit>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setCurrent(value);
                setTouched(false);
              }}
            >
              Undo changes
            </button>
          </div>
        </>
      ) : (
        <p className="muted small">Change something to save.</p>
      )}
    </AdminForm>
  );
}
