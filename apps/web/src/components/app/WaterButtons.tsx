'use client';

import { useActionState } from 'react';
import { addWater } from '@/actions/app';
import { idle } from '@/lib/form-state';
import { SubmitButton } from '../forms/SubmitButton';
import styles from './app.module.css';

const AMOUNTS = [250, 500];

/** Quick-add water buttons; each press logs that much water for today. */
export function WaterButtons({ locale, labels }: { locale: string; labels: { add: string; pending: string } }) {
  return (
    <div className={styles.waterButtons}>
      {AMOUNTS.map((ml) => (
        <WaterButton
          key={ml}
          locale={locale}
          ml={ml}
          label={labels.add.replace('{ml}', String(ml))}
          pending={labels.pending}
        />
      ))}
    </div>
  );
}

function WaterButton({ locale, ml, label, pending }: { locale: string; ml: number; label: string; pending: string }) {
  const [state, action] = useActionState(addWater.bind(null, locale, ml), idle);
  return (
    <form action={action}>
      <SubmitButton className="btn btn-secondary btn-sm" pendingLabel={pending}>
        + {label}
      </SubmitButton>
      <span role="status" className="visually-hidden">
        {state.status === 'success' ? state.message : ''}
      </span>
      {state.status === 'error' ? (
        <span role="alert" className="error-text">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
