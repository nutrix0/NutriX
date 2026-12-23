import { ApiError } from '@nutrix/api';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, Notice, Text } from '@/components/ui';
import { formatReset } from '@/features/ai/format';
import { useDecideProposal } from '../queries';
import type { CoachProposal } from '../types';

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const signed = (v: number, digits = 0) => `${v > 0 ? '+' : ''}${v.toFixed(digits)}`;

/** Plain-language lines describing the change (from the server's engine-computed preview). */
export function proposalLines(p: CoachProposal, t: (k: string, o?: Record<string, unknown>) => string): string[] {
  const pv = obj(p.preview);
  if (p.kind === 'meal_swap') {
    const from = obj(pv.from);
    const to = obj(pv.to);
    const lines = [
      t('proposals.mealSwap', {
        slot: str(pv.slotName) ?? str(pv.slot) ?? '',
        date: str(pv.date) ?? '',
        from: str(from.name) ?? '',
        to: str(to.name) ?? '',
      }),
    ];
    const kcal = num(to.kcalDeltaPct);
    const protein = num(to.proteinDeltaG);
    const deltas = [
      kcal !== null ? t('proposals.kcalDelta', { value: signed(kcal) }) : null,
      protein !== null ? t('proposals.proteinDelta', { value: signed(protein, 1) }) : null,
    ].filter(Boolean);
    if (deltas.length) lines.push(deltas.join(' · '));
    return lines;
  }
  if (p.kind === 'exercise_swap') {
    return [
      t('proposals.exerciseSwap', {
        day: str(pv.dayTitle) ?? '',
        from: str(obj(pv.from).name) ?? '',
        to: str(obj(pv.to).name) ?? '',
      }),
    ];
  }
  const next = obj(pv.next);
  const lines: string[] = [];
  const goal = str(pv.goal);
  if (goal) lines.push(t('proposals.goal', { goal: t(`onboarding:goal.options.${goal}.label`) }));
  const weight = num(pv.targetWeightKg);
  if (weight !== null) lines.push(t('proposals.targetWeight', { value: weight }));
  const kcal = num(next.calories);
  if (kcal !== null) lines.push(t('proposals.calories', { value: Math.round(kcal) }));
  const protein = num(next.proteinG);
  if (protein !== null) lines.push(t('proposals.protein', { value: Math.round(protein) }));
  const weekly = num(next.weeklyWeightChangeKg);
  if (weekly !== null && weekly !== 0) lines.push(t('proposals.weekly', { value: signed(weekly, 2) }));
  return lines;
}

/** A coach suggestion: what would change, and Accept / No thanks. Nothing changes until accepted. */
export function ProposalCard({ proposal }: { proposal: CoachProposal }) {
  const { t, i18n } = useTranslation(['coach', 'onboarding']);
  const decide = useDecideProposal();
  const [outcome, setOutcome] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);
  const pending = proposal.status === 'pending' && !outcome;

  const run = (decision: 'accept' | 'reject') => {
    setOutcome(null);
    decide.mutate(
      { id: proposal.id, decision },
      {
        onSuccess: () =>
          setOutcome(decision === 'accept' ? { tone: 'success', text: t('coach:proposals.accepted') } : null),
        onError: (err) => {
          const code = err instanceof ApiError ? err.code : null;
          const key =
            code === ('PROPOSAL_STALE' as string)
              ? 'coach:proposals.staleError'
              : code === ('PROPOSAL_EXPIRED' as string)
                ? 'coach:proposals.expiredError'
                : code === 'CONFLICT'
                  ? 'coach:proposals.decided'
                  : 'coach:errors.other.body';
          setOutcome({ tone: 'warning', text: t(key) });
        },
      },
    );
  };

  // proposalLines takes plain keys ("proposals.…" in coach, "onboarding:…" for goal labels).
  const tr = (k: string, o?: Record<string, unknown>) =>
    (t as unknown as (key: string, opts?: object) => string)(k.includes(':') ? k : `coach:${k}`, o);
  const title = t(`coach:proposals.kind.${proposal.kind}`);
  return (
    <Card tone="primary" accessibilityLabel={title}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text variant="label">{title}</Text>
        <Text variant="caption" color="textMuted">
          {t(`coach:proposals.status.${proposal.status}`)}
        </Text>
      </View>
      {proposalLines(proposal, tr).map((line) => (
        <Text key={line}>{line}</Text>
      ))}
      {proposal.reason ? (
        <Text variant="caption" color="textMuted">
          {proposal.reason}
        </Text>
      ) : null}
      {proposal.status === 'stale' && proposal.staleReason ? (
        <Text variant="caption" color="textMuted">
          {proposal.staleReason}
        </Text>
      ) : null}
      {pending ? (
        <>
          <Text variant="caption" color="textMuted">
            {t('coach:proposals.expires', { time: formatReset(proposal.expiresAt, i18n.language) })}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title={t('coach:proposals.accept')}
              onPress={() => run('accept')}
              loading={decide.isPending && decide.variables?.decision === 'accept'}
              disabled={decide.isPending}
              style={{ flex: 1 }}
            />
            <Button
              title={t('coach:proposals.reject')}
              variant="secondary"
              onPress={() => run('reject')}
              loading={decide.isPending && decide.variables?.decision === 'reject'}
              disabled={decide.isPending}
              style={{ flex: 1 }}
            />
          </View>
        </>
      ) : null}
      {outcome ? <Notice tone={outcome.tone}>{outcome.text}</Notice> : null}
    </Card>
  );
}
