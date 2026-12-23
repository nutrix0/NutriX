import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, Chips, Notice, Stepper, Text, TextField } from '@/components/ui';
import { parseNumber } from '@/features/onboarding/forms';
import { ACTIVITY_LEVELS, GOALS, LIMITS, SESSION_MINUTES } from '@/features/onboarding/options';
import { usePreviewTargets, type CurrentTargets, type PreviewRequest } from './api';
import { changedSections, signed } from './format';
import { TargetsSummary } from './TargetsSummary';

type Inputs = CurrentTargets['inputs'];
type Minutes = (typeof SESSION_MINUTES)[number];

/** Try different inputs and see how targets would change. Nothing is saved. */
export function WhatIf({ inputs }: { inputs: Inputs }) {
  const { t, i18n } = useTranslation(['targets', 'onboarding', 'common']);
  const lang = i18n.language;
  const preview = usePreviewTargets();
  const [goal, setGoal] = useState(inputs.goal);
  const [weight, setWeight] = useState(String(inputs.weightKg));
  const [activityLevel, setActivity] = useState(inputs.activityLevel);
  const [days, setDays] = useState(inputs.sessionsPerWeek);
  const [minutes, setMinutes] = useState<Minutes | undefined>(
    (SESSION_MINUTES as readonly number[]).includes(inputs.sessionMinutes)
      ? (inputs.sessionMinutes as Minutes)
      : undefined,
  );
  const [weightError, setWeightError] = useState<string | undefined>();
  const [nothingChanged, setNothingChanged] = useState(false);

  function run() {
    setNothingChanged(false);
    const w = parseNumber(weight);
    if (w === null || Number.isNaN(w) || w < LIMITS.weightKg.min || w > LIMITS.weightKg.max) {
      setWeightError(t('onboarding:errors.range', LIMITS.weightKg));
      return;
    }
    setWeightError(undefined);
    const base: Record<string, Record<string, unknown>> = {
      goal: { goal: inputs.goal },
      body: { currentWeightKg: inputs.weightKg },
      activity: { activityLevel: inputs.activityLevel },
      workout: { daysPerWeek: inputs.sessionsPerWeek, sessionMinutes: inputs.sessionMinutes },
    };
    const next: Record<string, Record<string, unknown>> = {
      goal: { goal },
      body: { currentWeightKg: w },
      activity: { activityLevel },
      workout: { daysPerWeek: days, sessionMinutes: minutes },
    };
    const body = changedSections(next, base) as PreviewRequest;
    if (Object.keys(body).length === 0) {
      setNothingChanged(true);
      return;
    }
    preview.mutate(body);
  }

  const changes = preview.data?.changes;
  const showNumbers = preview.data?.targets.display.showCalorieNumbers ?? true;
  return (
    <Card>
      <Text variant="heading">{t('targets:whatIf.title')}</Text>
      <Text variant="caption" color="textMuted">
        {t('targets:whatIf.body')}
      </Text>
      <Chips
        label={t('onboarding:goal.goal')}
        options={GOALS.map((g) => ({ value: g, label: t(`onboarding:goal.options.${g}.label`) }))}
        value={goal}
        onChange={setGoal}
      />
      <TextField
        label={t('onboarding:body.currentWeightKg')}
        value={weight}
        onChangeText={setWeight}
        keyboardType="decimal-pad"
        inputMode="decimal"
        suffix={t('common:units.kg')}
        maxLength={6}
        error={weightError}
      />
      <Chips
        label={t('onboarding:activity.activityLevel')}
        options={ACTIVITY_LEVELS.map((a) => ({ value: a, label: t(`onboarding:activity.levels.${a}.label`) }))}
        value={activityLevel}
        onChange={setActivity}
      />
      <View style={{ flexDirection: 'row' }}>
        <Stepper
          label={t('onboarding:workout.daysPerWeek')}
          value={days}
          min={LIMITS.daysPerWeek.min}
          max={LIMITS.daysPerWeek.max}
          onChange={setDays}
        />
      </View>
      <Chips
        label={t('onboarding:workout.sessionMinutes')}
        options={SESSION_MINUTES.map((m) => ({ value: m, label: t('onboarding:workout.minutes', { count: m }) }))}
        value={minutes}
        onChange={setMinutes}
      />
      {nothingChanged ? <Notice tone="info">{t('targets:whatIf.nothingChanged')}</Notice> : null}
      {preview.isError ? <Notice tone="danger">{errorMessage(preview.error, t)}</Notice> : null}
      <Button title={t('targets:whatIf.run')} variant="secondary" loading={preview.isPending} onPress={run} />
      {preview.data ? (
        <View style={{ gap: 8 }}>
          <Text variant="label">{t('targets:whatIf.result')}</Text>
          <TargetsSummary targets={preview.data.targets} />
          {changes ? (
            <View style={{ gap: 2 }}>
              <Text variant="label">{t('targets:whatIf.changes')}</Text>
              {showNumbers ? (
                <Text variant="caption">
                  {t('targets:calories')}: {signed(changes.calories, 0, lang)} {t('common:units.kcal')}
                </Text>
              ) : null}
              <Text variant="caption">
                {t('targets:protein')}: {signed(changes.proteinG, 0, lang)} {t('common:units.g')}
              </Text>
              <Text variant="caption">
                {t('targets:water')}: {signed(changes.waterMl / 1000, 1, lang)} {t('targets:litres')}
              </Text>
              <Text variant="caption">
                {t('targets:whatIf.weeklyChange', { value: signed(changes.weeklyWeightChangeKg, 2, lang) })}
              </Text>
            </View>
          ) : null}
          {preview.data.targets.notes.map((n) => (
            <Text key={n.code} variant="caption" color="textMuted">
              • {n.message}
            </Text>
          ))}
          <Text variant="caption" color="textMuted">
            {t('targets:whatIf.notSaved')}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}
