import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Notice, Text } from '@/components/ui';
import type { PlanIssue, WorkoutPlan } from '../types';

/** Item a validator path points at: `days.2.items.1.exerciseId` → that item's id. */
export function itemForPath(plan: WorkoutPlan, path: string): { dayIndex: number; itemId: string } | null {
  const m = /^days\.(\d+)\.items\.(\d+)/.exec(path);
  if (!m) return null;
  const day = plan.days[Number(m[1])];
  const item = day?.items[Number(m[2])];
  return day && item ? { dayIndex: day.dayIndex, itemId: item.itemId } : null;
}

/** Item ids with an error / warning, for highlighting rows. */
export function issueHighlights(plan: WorkoutPlan): Map<string, 'error' | 'warning'> {
  const out = new Map<string, 'error' | 'warning'>();
  for (const w of plan.validation?.warnings ?? []) {
    const it = itemForPath(plan, w.path);
    if (it) out.set(it.itemId, 'warning');
  }
  for (const e of plan.validation?.errors ?? []) {
    const it = itemForPath(plan, e.path);
    if (it) out.set(it.itemId, 'error');
  }
  return out;
}

function IssueRows({ plan, issues, fixable }: { plan: WorkoutPlan; issues: PlanIssue[]; fixable: boolean }) {
  const { t } = useTranslation('workouts');
  return (
    <View style={{ gap: 8 }}>
      {issues.map((issue, i) => {
        const target = fixable ? itemForPath(plan, issue.path) : null;
        return (
          <View key={`${issue.code}-${issue.path}-${i}`} style={{ gap: 4 }}>
            <Text variant="caption">• {issue.message}</Text>
            {target && plan.status === 'active' ? (
              <Button
                title={t('plan.fix')}
                size="sm"
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: '/workout/swap', params: { planId: plan.id, itemId: target.itemId } })
                }
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** Validation errors (must fix) and warnings (good to know) for a plan, re-checked by the server on every read. */
export function IssueList({ plan }: { plan: WorkoutPlan }) {
  const { t } = useTranslation('workouts');
  const errors = plan.validation?.errors ?? [];
  const warnings = plan.validation?.warnings ?? [];
  return (
    <View style={{ gap: 8 }}>
      {errors.length ? (
        <Notice tone="danger" title={t('plan.errors')}>
          <View style={{ gap: 8 }}>
            <Text variant="caption">{t('plan.errorsBody')}</Text>
            <IssueRows plan={plan} issues={errors} fixable />
          </View>
        </Notice>
      ) : null}
      {warnings.length ? (
        <Notice tone="warning" title={t('plan.warnings')}>
          <IssueRows plan={plan} issues={warnings} fixable />
        </Notice>
      ) : null}
      {plan.notes.length ? (
        <Notice tone="info" title={t('plan.notes')}>
          <View style={{ gap: 4 }}>
            {plan.notes.map((n) => (
              <Text key={n.code} variant="caption">
                • {n.message}
              </Text>
            ))}
          </View>
        </Notice>
      ) : null}
    </View>
  );
}
