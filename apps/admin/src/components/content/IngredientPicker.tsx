'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { searchFoods } from '@/actions/content';
import { messagesFor, move } from '@/lib/paths';
import { ListButtons } from './FieldInput';

type Ingredient = { food: string; grams: number; optional?: boolean };
type Hit = { key: string; name: string; status: string };

/** Ingredient rows (food slug + raw grams), with a food search to add more. */
export function IngredientPicker({
  value,
  onChange,
  errors,
  path,
  readOnly,
}: {
  value: Ingredient[];
  onChange: (v: Ingredient[]) => void;
  errors: readonly string[];
  path: string;
  readOnly?: boolean;
}) {
  const id = useId();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(-1);
  const [searchError, setSearchError] = useState<string | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const n = ++seq.current;
    const t = setTimeout(() => {
      void searchFoods(term).then((r) => {
        if (n !== seq.current) return;
        if (Array.isArray(r)) {
          setHits(r);
          setSearchError(null);
          setActive(r.length ? 0 : -1);
        } else setSearchError(r.message ?? 'Search failed');
      });
    }, 220);
    return () => clearTimeout(t);
  }, [q]);

  const shown = q.trim().length < 2 ? [] : hits;
  const add = (h: Hit) => {
    if (!value.some((i) => i.food === h.key)) onChange([...value, { food: h.key, grams: 100 }]);
    setQ('');
    setHits([]);
  };
  const update = (i: number, patch: Partial<Ingredient>) =>
    onChange(value.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <div className="stack-sm">
      {value.length ? (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Food (slug)</th>
                <th className="num">Raw grams</th>
                <th>Optional</th>
                {readOnly ? null : <th>Order</th>}
              </tr>
            </thead>
            <tbody>
              {value.map((ing, i) => {
                const msgs = messagesFor(errors, `${path}.${i}`);
                const missing = errors.filter(
                  (e) => e.includes(`"${ing.food}"`) || e.includes(` ${ing.food} `) || e.endsWith(` ${ing.food}`),
                );
                return (
                  <tr key={`${ing.food}-${i}`}>
                    <td>
                      <span className="mono">{ing.food}</span>
                      {[...msgs, ...missing].map((m) => (
                        <p key={m} className="error-text">
                          {m}
                        </p>
                      ))}
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        aria-label={`Grams of ${ing.food}`}
                        min={1}
                        max={5000}
                        step="any"
                        readOnly={readOnly}
                        value={ing.grams}
                        style={{ width: 96, textAlign: 'right' }}
                        onChange={(e) => update(i, { grams: Number(e.target.value) })}
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`${ing.food} is optional`}
                        disabled={readOnly}
                        checked={ing.optional === true}
                        onChange={(e) => update(i, { optional: e.target.checked || undefined })}
                      />
                    </td>
                    {readOnly ? null : (
                      <td>
                        <ListButtons
                          index={i}
                          length={value.length}
                          label={ing.food}
                          onMove={(to) => onChange(move(value, i, to))}
                          onRemove={() => onChange(value.filter((_, j) => j !== i))}
                        />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">No ingredients yet.</p>
      )}
      {readOnly ? null : (
        <div className="field" style={{ position: 'relative', maxWidth: 420 }}>
          <label htmlFor={id}>Add a food</label>
          <input
            id={id}
            type="search"
            role="combobox"
            aria-expanded={shown.length > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
            aria-autocomplete="list"
            placeholder="Search foods by name or alias"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(shown.length - 1, a + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (shown[active]) add(shown[active]);
              } else if (e.key === 'Escape') setHits([]);
            }}
          />
          {searchError ? <p className="error-text">{searchError}</p> : null}
          {shown.length ? (
            <ul className="suggestions" role="listbox" id={`${id}-list`}>
              {shown.map((h, i) => (
                <li
                  key={h.key}
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    add(h);
                  }}
                >
                  {h.name} <span className="mono muted small">{h.key}</span>
                  {h.status !== 'published' ? (
                    <span className="pill red" style={{ marginLeft: 6 }}>
                      {h.status}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}
