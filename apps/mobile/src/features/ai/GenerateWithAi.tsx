import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, Notice, ProgressBar, Text } from '@/components/ui';
import { aiErrorView } from './errors';
import { quotaFor, useAiStatus } from './status';
import { useGeneratePlan, type PlanKind } from './useGeneratePlan';
import { formatReset } from './format';

/**
 * "Generate with AI" for meal or workout plans. Renders nothing unless the server says AI is on,
 * so a user never sees an action that can't work.
 */
export function GenerateWithAi({ kind }: { kind: PlanKind }) {
  const { t, i18n } = useTranslation('coach');
  const router = useRouter();
  const status = useAiStatus();
  const gen = useGeneratePlan(kind);
  const quota = quotaFor(status.data, kind);

  const { state } = gen;

  if (!status.enabled) return null;

  const title = t(kind === 'meal_plan' ? 'generate.mealTitle' : 'generate.workoutTitle');
  const openPlan = () => {
    if (state.phase !== 'done') return;
    if (kind === 'meal_plan') router.push('/diet/week');
    else router.push({ pathname: '/workout/plan/[id]', params: { id: state.planId } });
    gen.reset();
  };

  return (
    <Card tone="soft" accessibilityLabel={title}>
      <Text variant="heading">{title}</Text>
      {state.phase === 'idle' ? (
        <>
          <Text color="textMuted">{t(kind === 'meal_plan' ? 'generate.mealBody' : 'generate.workoutBody')}</Text>
          {quota ? (
            <Text variant="caption" color="textMuted">
              {t(`generate.quota_${quota.period}`, { count: quota.remaining })}
            </Text>
          ) : null}
          <Button title={t('generate.start')} onPress={() => void gen.start()} disabled={quota?.remaining === 0} />
        </>
      ) : null}
      {gen.busy ? (
        <View style={{ gap: 8 }}>
          <Text>{t(`generate.stage.${state.phase === 'polling' ? state.job.stage : 'queued'}`)}</Text>
          <ProgressBar
            value={(state.phase === 'polling' ? state.job.progress : 0) / 100}
            label={t('generate.progressLabel')}
          />
        </View>
      ) : null}
      {state.phase === 'done' ? (
        <View style={{ gap: 8 }}>
          {state.mode === 'ai' && !state.fallbackReason ? (
            <Notice tone="success" title={t('generate.aiReady')} />
          ) : (
            <Notice tone="info" title={t('generate.standardReady')}>
              {t(`generate.fallback.${state.fallbackReason ?? 'validation_failed'}`)}
            </Notice>
          )}
          <Button title={t('generate.open')} onPress={openPlan} />
        </View>
      ) : null}
      {state.phase === 'failed' ? (
        <FailedGeneration
          error={state.error}
          resetAt={quota?.resetAt ?? null}
          locale={i18n.language}
          onRetry={() => void gen.start()}
          onPrivacy={() => router.push('/settings/privacy')}
        />
      ) : null}
    </Card>
  );
}

function FailedGeneration(props: {
  error: unknown;
  resetAt: string | null;
  locale: string;
  onRetry: () => void;
  onPrivacy: () => void;
}) {
  const { t } = useTranslation('coach');
  const view = aiErrorView(props.error);
  const resetAt = view.resetAt ?? props.resetAt;
  return (
    <View style={{ gap: 8 }}>
      <Notice tone="warning" title={t(`errors.${view.kind}.title`)}>
        {view.kind === 'quota' && resetAt
          ? t('errors.quota.bodyAt', { time: formatReset(resetAt, props.locale) })
          : t(`errors.${view.kind}.body`)}
      </Notice>
      {view.kind === 'consent' ? <Button title={t('errors.consent.action')} onPress={props.onPrivacy} /> : null}
      {view.retryable ? <Button title={t('common:actions.retry')} variant="secondary" onPress={props.onRetry} /> : null}
    </View>
  );
}
