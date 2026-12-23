'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { createItem, saveDraft } from '@/actions/content';
import { StepUpDialog } from '@/components/AdminForm';
import type { ActionResult } from '@/lib/action-result';
import { SPECS, TYPE_LABEL, type ContentType } from '@/lib/content-spec';
import { num } from '@/lib/format';
import { setIn, type Doc } from '@/lib/paths';
import { FieldInput } from './FieldInput';

export interface Validation {
  errors: string[];
  warnings: string[];
  safetyChanges: string[];
}

/**
 * The structured editor for one content item. The whole document lives here; each input edits one
 * path, so fields the form doesn't show are kept. "Advanced" edits the same document as JSON.
 */
export function ContentEditor({
  type,
  itemKey,
  initial,
  etag,
  validation,
  readOnly = false,
  mode,
}: {
  type: ContentType;
  itemKey: string | null;
  initial: Doc;
  etag: string | null;
  validation: Validation | null;
  readOnly?: boolean;
  mode: 'create' | 'edit' | 'view';
}) {
  const router = useRouter();
  const [doc, setDoc] = useState<Doc>(initial);
  const [view, setView] = useState<'form' | 'json'>('form');
  const [json, setJson] = useState(() => JSON.stringify(initial, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [key, setKey] = useState(itemKey ?? '');
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [derived, setDerived] = useState<Record<string, unknown> | null>(null);
  const [stepUp, setStepUp] = useState(false);
  const [pending, start] = useTransition();
  const errors = useMemo(() => validation?.errors ?? [], [validation]);
  const keyField = TYPE_LABEL[type].key;
  const conflict = result?.status === 'error' && /changed since|someone else|reload/i.test(result.message ?? '');

  const onChange = (path: string, value: unknown) => {
    setDoc((d) => setIn(d, path, value));
    setDirty(true);
  };

  const switchView = (to: 'form' | 'json') => {
    if (to === view) return;
    if (to === 'json') {
      setJson(JSON.stringify(doc, null, 2));
      setJsonError(null);
    } else {
      try {
        const parsed = JSON.parse(json) as unknown;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
          throw new Error('The document must be a JSON object.');
        setDoc(parsed as Doc);
        setJsonError(null);
      } catch (e) {
        setJsonError(e instanceof Error ? e.message : 'Invalid JSON');
        return;
      }
    }
    setView(to);
  };

  const save = () => {
    let current = doc;
    if (view === 'json') {
      try {
        current = JSON.parse(json) as Doc;
      } catch (e) {
        setJsonError(e instanceof Error ? e.message : 'Invalid JSON');
        return;
      }
    }
    const form = new FormData();
    form.set('data', JSON.stringify(current));
    form.set('key', key);
    start(async () => {
      const r = mode === 'create' ? await createItem(type, form) : await saveDraft(type, itemKey!, etag!, form);
      if (r.status === 'stepUp') return setStepUp(true);
      if (r.status === 'signedOut') return router.push(`/session-ended?reason=${r.reason ?? 'signed_out'}`);
      setResult(r);
      if (r.status === 'success') {
        setDirty(false);
        const d = (r.data ?? {}) as { derived?: Record<string, unknown> | null };
        if (d.derived) setDerived(d.derived);
        if (r.redirect) router.push(r.redirect);
        else router.refresh();
      }
    });
  };

  return (
    <div className="stack">
      {mode === 'create' ? (
        <div className="card">
          <div className="field" style={{ maxWidth: 420 }}>
            <label htmlFor="item-key">{keyField === 'slug' ? 'Slug (permanent id)' : 'Code (permanent id)'}</label>
            <input
              id="item-key"
              className="mono"
              value={key}
              onChange={(e) => setKey(e.target.value.toLowerCase())}
              placeholder={keyField === 'slug' ? 'masala-oats' : 'workouts_25'}
              aria-invalid={result?.fields?.key ? true : undefined}
            />
            <span className="help">Used in links and plans. It can’t be changed after the item is created.</span>
            {result?.fields?.key ? <p className="error-text">{result.fields.key}</p> : null}
          </div>
        </div>
      ) : null}

      {validation && (validation.errors.length || validation.warnings.length || validation.safetyChanges.length) ? (
        <section className="card" aria-label="Checks on this draft">
          {validation.errors.length ? (
            <div className="notice danger" role="alert">
              <strong>
                {validation.errors.length} problem{validation.errors.length === 1 ? '' : 's'} to fix before this can be
                submitted:
              </strong>
              <ul style={{ margin: '6px 0 0 18px' }}>
                {validation.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {validation.warnings.length ? (
            <div className="notice warning" style={{ marginTop: 8 }}>
              <strong>Warnings:</strong>
              <ul style={{ margin: '6px 0 0 18px' }}>
                {validation.warnings.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {validation.safetyChanges.length ? (
            <div className="notice warning" style={{ marginTop: 8 }}>
              <strong>Safety-relevant changes</strong> (the publisher must add a review note):{' '}
              {validation.safetyChanges.join('; ')}
            </div>
          ) : null}
        </section>
      ) : null}

      {type === 'recipes' && derived ? <NutritionPreview derived={derived} /> : null}

      <nav className="tabs" aria-label="Editor view">
        <button type="button" aria-current={view === 'form' ? 'page' : undefined} onClick={() => switchView('form')}>
          Form
        </button>
        <button type="button" aria-current={view === 'json' ? 'page' : undefined} onClick={() => switchView('json')}>
          Advanced (JSON)
        </button>
      </nav>

      {view === 'form' ? (
        SPECS[type].map((section) => (
          <section className="card" key={section.title}>
            <h2>{section.title}</h2>
            <div className="form-grid">
              {section.fields.map((f) => (
                <FieldInput
                  key={f.path}
                  field={f}
                  doc={doc}
                  base=""
                  errors={errors}
                  onChange={onChange}
                  readOnly={readOnly}
                />
              ))}
            </div>
          </section>
        ))
      ) : (
        <section className="card">
          <div className="field">
            <label htmlFor="json-doc">Document</label>
            <textarea
              id="json-doc"
              className="mono"
              rows={28}
              spellCheck={false}
              readOnly={readOnly}
              value={json}
              onChange={(e) => {
                setJson(e.target.value);
                setDirty(true);
              }}
              aria-invalid={jsonError ? true : undefined}
            />
            <span className="help">
              The same document the form edits, including fields the form doesn’t show. The API validates it the same
              way.
            </span>
            {jsonError ? <p className="error-text">{jsonError}</p> : null}
          </div>
        </section>
      )}

      {readOnly ? null : (
        <div className="sticky-bar">
          <div aria-live="polite" style={{ flex: 1 }}>
            {result?.status === 'error' ? (
              <span className="error-text" role="alert">
                {result.message}
                {conflict ? (
                  <>
                    {' '}
                    <button type="button" className="btn-ghost btn-sm" onClick={() => router.refresh()}>
                      Load the latest
                    </button>
                  </>
                ) : null}
              </span>
            ) : result?.status === 'success' ? (
              <span className="muted">{result.message}</span>
            ) : dirty ? (
              <span className="muted">Unsaved changes</span>
            ) : null}
          </div>
          <button type="button" className="btn" disabled={pending} onClick={save}>
            {pending ? 'Saving…' : mode === 'create' ? 'Create draft' : 'Save draft'}
          </button>
        </div>
      )}
      {stepUp ? (
        <StepUpDialog
          onCancel={() => setStepUp(false)}
          onVerified={() => {
            setStepUp(false);
            save();
          }}
        />
      ) : null}
    </div>
  );
}

/** What the server computed from the ingredients on the last save. */
export function NutritionPreview({ derived }: { derived: Record<string, unknown> }) {
  const per100 = (derived.per100g ?? {}) as Record<string, number>;
  const perServing = (derived.perServing ?? {}) as Record<string, number>;
  const rows: [string, string, number][] = [
    ['Energy', 'kcal', 0],
    ['proteinG', 'g', 1],
    ['carbsG', 'g', 1],
    ['fatG', 'g', 1],
    ['fibreG', 'g', 1],
    ['sodiumMg', 'mg', 0],
  ];
  const label = (k: string) =>
    ({ Energy: 'Energy', proteinG: 'Protein', carbsG: 'Carbs', fatG: 'Fat', fibreG: 'Fibre', sodiumMg: 'Sodium' })[k] ??
    k;
  const keyOf = (k: string) => (k === 'Energy' ? 'kcal' : k);
  return (
    <section className="card" aria-label="Nutrition computed by the server">
      <header>
        <h2>Nutrition preview</h2>
        <span className="muted small">computed by the server from the ingredients on the last save</span>
      </header>
      <div className="grid-2">
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Nutrient</th>
                <th className="num">Per 100 g</th>
                <th className="num">
                  Per serving{derived.defaultServingGrams ? ` (${num(derived.defaultServingGrams as number)} g)` : ''}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([k, unit, d]) => (
                <tr key={k}>
                  <td>{label(k)}</td>
                  <td className="num">
                    {per100[keyOf(k)] === undefined ? '—' : `${num(per100[keyOf(k)], d)} ${unit}`}
                  </td>
                  <td className="num">
                    {perServing[keyOf(k)] === undefined ? '—' : `${num(perServing[keyOf(k)], d)} ${unit}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="facts">
          <dt>Diet type</dt>
          <dd>{String(derived.dietType ?? '—')}</dd>
          <dt>Jain-friendly</dt>
          <dd>{derived.jainFriendly ? 'Yes' : 'No'}</dd>
          <dt>Allergens</dt>
          <dd>{((derived.allergens as string[] | undefined) ?? []).join(', ') || 'None'}</dd>
          <dt>Flags</dt>
          <dd>{((derived.flags as string[] | undefined) ?? []).join(', ') || 'None'}</dd>
          <dt>Uncertainty</dt>
          <dd>±{num(derived.uncertaintyPct as number)}%</dd>
          <dt>Cost tier</dt>
          <dd>{String(derived.costTier ?? '—')}</dd>
        </dl>
      </div>
    </section>
  );
}
