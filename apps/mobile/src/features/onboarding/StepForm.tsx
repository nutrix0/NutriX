import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Chips, Stepper, Text, TextField, type ChipOption } from '@/components/ui';
import type { Drafts, FieldError } from './forms';
import {
  ACTIVITY_LEVELS,
  ALLERGENS,
  BUDGETS,
  CUISINES,
  DAILY_ACTIVITY,
  DIET_TYPES,
  EQUIPMENT,
  EXPERIENCE,
  GOALS,
  LIMITS,
  LOCATIONS,
  REGIONS,
  RESTRICTIONS,
  SESSION_MINUTES,
  SEXES,
  type StepId,
} from './options';

/** Translates a client-side field error. */
export function fieldErrorText(t: TFunction, e: FieldError): string {
  return t(`onboarding:errors.${e.code}`, e);
}

export interface StepFormProps<S extends StepId> {
  step: S;
  draft: Drafts[S];
  onChange: (draft: Drafts[S]) => void;
  /** Translated messages by field. */
  errors: Record<string, string>;
}

/** Form for one onboarding step; the same form is used for editing the profile later. */
export function StepForm<S extends StepId>(props: StepFormProps<S>) {
  const Form = FORMS[props.step] as unknown as (p: FormProps<Drafts[S]>) => React.ReactElement;
  return <Form draft={props.draft} onChange={props.onChange} errors={props.errors} />;
}

interface FormProps<D> {
  draft: D;
  onChange: (d: D) => void;
  errors: Record<string, string>;
}

function useOptions() {
  const { t } = useTranslation(['onboarding', 'common']);
  const opts = <T extends string | number>(
    values: readonly T[],
    prefix: string,
    withDescription = false,
  ): ChipOption<T>[] =>
    values.map((v) => ({
      value: v,
      // Options with descriptions are { label, description } objects; the rest are plain strings.
      ...(withDescription
        ? {
            label: t(`onboarding:${prefix}.${String(v)}.label`),
            description: t(`onboarding:${prefix}.${String(v)}.description`),
          }
        : { label: t(`onboarding:${prefix}.${String(v)}`) }),
    }));
  return { t, opts };
}

function Basics({ draft, onChange, errors }: FormProps<Drafts['basics']>) {
  const { t, opts } = useOptions();
  return (
    <>
      <TextField
        label={t('onboarding:basics.displayName')}
        value={draft.displayName}
        onChangeText={(displayName) => onChange({ ...draft, displayName })}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={LIMITS.displayName.max}
        error={errors.displayName}
      />
      <Chips
        label={t('onboarding:basics.sexForCalc')}
        options={opts(SEXES, 'basics.sex')}
        value={draft.sexForCalc}
        onChange={(sexForCalc) => onChange({ ...draft, sexForCalc })}
        error={errors.sexForCalc}
      />
      <Text variant="caption" color="textMuted">
        {t('onboarding:basics.sexHelp')}
      </Text>
      <TextField
        label={t('onboarding:basics.gender')}
        helper={t('onboarding:basics.genderHelp')}
        value={draft.gender}
        onChangeText={(gender) => onChange({ ...draft, gender })}
        maxLength={LIMITS.gender.max}
        error={errors.gender}
      />
    </>
  );
}

function Body({ draft, onChange, errors }: FormProps<Drafts['body']>) {
  const { t } = useTranslation(['onboarding', 'common']);
  const num = (field: keyof Drafts['body'], label: string, unit: string, helper?: string) => (
    <TextField
      label={label}
      helper={helper}
      value={draft[field]}
      onChangeText={(v) => onChange({ ...draft, [field]: v })}
      keyboardType="decimal-pad"
      inputMode="decimal"
      suffix={unit}
      maxLength={6}
      error={errors[field]}
    />
  );
  return (
    <>
      {num('heightCm', t('onboarding:body.heightCm'), t('common:units.cm'))}
      {num('currentWeightKg', t('onboarding:body.currentWeightKg'), t('common:units.kg'))}
      {num('waistCm', t('onboarding:body.waistCm'), t('common:units.cm'), t('onboarding:body.waistHelp'))}
    </>
  );
}

function Goal({ draft, onChange, errors }: FormProps<Drafts['goal']>) {
  const { t, opts } = useOptions();
  return (
    <>
      <Chips
        layout="list"
        label={t('onboarding:goal.goal')}
        options={opts(GOALS, 'goal.options', true)}
        value={draft.goal}
        onChange={(goal) => onChange({ ...draft, goal })}
        error={errors.goal}
      />
      <TextField
        label={t('onboarding:goal.targetWeightKg')}
        helper={t('onboarding:goal.targetWeightHelp')}
        value={draft.targetWeightKg}
        onChangeText={(targetWeightKg) => onChange({ ...draft, targetWeightKg })}
        keyboardType="decimal-pad"
        inputMode="decimal"
        suffix={t('common:units.kg')}
        maxLength={6}
        error={errors.targetWeightKg}
      />
    </>
  );
}

function Activity({ draft, onChange, errors }: FormProps<Drafts['activity']>) {
  const { t, opts } = useOptions();
  return (
    <>
      <Chips
        layout="list"
        label={t('onboarding:activity.activityLevel')}
        options={opts(ACTIVITY_LEVELS, 'activity.levels', true)}
        value={draft.activityLevel}
        onChange={(activityLevel) => onChange({ ...draft, activityLevel })}
        error={errors.activityLevel}
      />
      <Chips
        layout="list"
        label={t('onboarding:activity.experience')}
        options={opts(EXPERIENCE, 'activity.experienceLevels', true)}
        value={draft.experience}
        onChange={(experience) => onChange({ ...draft, experience })}
        error={errors.experience}
      />
      <Chips
        label={t('onboarding:activity.dailyActivity')}
        options={opts(DAILY_ACTIVITY, 'activity.daily')}
        value={draft.dailyActivity}
        onChange={(dailyActivity) => onChange({ ...draft, dailyActivity })}
        error={errors.dailyActivity}
      />
    </>
  );
}

function Workout({ draft, onChange, errors }: FormProps<Drafts['workout']>) {
  const { t, opts } = useOptions();
  const weekdays = t('common:weekdays', { returnObjects: true }) as string[];
  // Monday first, as most Indian calendars and gyms schedule weeks.
  const dayOptions: ChipOption<number>[] = [1, 2, 3, 4, 5, 6, 0].map((d) => ({
    value: d,
    label: weekdays[d] ?? String(d),
  }));
  return (
    <>
      <Chips
        layout="list"
        label={t('onboarding:workout.location')}
        options={opts(LOCATIONS, 'workout.locations', true)}
        value={draft.location}
        onChange={(location) => onChange({ ...draft, location })}
        error={errors.location}
      />
      <View style={{ flexDirection: 'row' }}>
        <Stepper
          label={t('onboarding:workout.daysPerWeek')}
          value={draft.daysPerWeek}
          min={LIMITS.daysPerWeek.min}
          max={LIMITS.daysPerWeek.max}
          onChange={(daysPerWeek) => onChange({ ...draft, daysPerWeek })}
          decreaseLabel={t('onboarding:workout.fewerDays')}
          increaseLabel={t('onboarding:workout.moreDays')}
        />
      </View>
      {errors.daysPerWeek ? (
        <Text variant="caption" color="danger">
          {errors.daysPerWeek}
        </Text>
      ) : null}
      <Chips
        multiple
        label={t('onboarding:workout.preferredDays')}
        options={dayOptions}
        value={draft.preferredDays}
        onChange={(preferredDays) => onChange({ ...draft, preferredDays })}
        error={errors.preferredDays}
      />
      <Text variant="caption" color="textMuted">
        {t('onboarding:workout.preferredDaysHelp', { count: draft.daysPerWeek })}
      </Text>
      <Chips
        label={t('onboarding:workout.sessionMinutes')}
        options={SESSION_MINUTES.map((m) => ({ value: m, label: t('onboarding:workout.minutes', { count: m }) }))}
        value={draft.sessionMinutes}
        onChange={(sessionMinutes) => onChange({ ...draft, sessionMinutes })}
        error={errors.sessionMinutes}
      />
      <Chips
        multiple
        exclusive="none"
        label={t('onboarding:workout.equipment')}
        options={opts(EQUIPMENT, 'workout.equipmentOptions')}
        value={draft.equipment}
        onChange={(equipment) => onChange({ ...draft, equipment })}
        error={errors.equipment}
      />
    </>
  );
}

function Diet({ draft, onChange, errors }: FormProps<Drafts['diet']>) {
  const { t, opts } = useOptions();
  return (
    <>
      <Chips
        layout="list"
        label={t('onboarding:diet.type')}
        options={opts(DIET_TYPES, 'diet.types', true)}
        value={draft.type}
        onChange={(type) => onChange({ ...draft, type })}
        error={errors.type}
      />
      <Chips
        multiple
        options={[{ value: 'jain', label: t('onboarding:diet.jainFriendly') }]}
        value={draft.jainFriendly ? ['jain'] : []}
        onChange={(v) => onChange({ ...draft, jainFriendly: v.includes('jain') })}
      />
      <Chips
        multiple
        label={t('onboarding:diet.allergies')}
        options={opts(ALLERGENS, 'diet.allergens')}
        value={draft.allergies}
        onChange={(allergies) => onChange({ ...draft, allergies })}
        error={errors.allergies}
      />
      <Chips
        multiple
        label={t('onboarding:diet.restrictions')}
        options={opts(RESTRICTIONS, 'diet.restrictionOptions')}
        value={draft.restrictions}
        onChange={(restrictions) => onChange({ ...draft, restrictions })}
        error={errors.restrictions}
      />
      <Chips
        multiple
        label={t('onboarding:diet.cuisines')}
        options={opts(CUISINES, 'diet.cuisineOptions')}
        value={draft.cuisines}
        onChange={(cuisines) => onChange({ ...draft, cuisines })}
        error={errors.cuisines}
      />
      <View style={{ flexDirection: 'row' }}>
        <Stepper
          label={t('onboarding:diet.mealsPerDay')}
          value={draft.mealsPerDay}
          min={LIMITS.mealsPerDay.min}
          max={LIMITS.mealsPerDay.max}
          onChange={(mealsPerDay) => onChange({ ...draft, mealsPerDay })}
          decreaseLabel={t('onboarding:diet.fewerMeals')}
          increaseLabel={t('onboarding:diet.moreMeals')}
        />
      </View>
      {errors.mealsPerDay ? (
        <Text variant="caption" color="danger">
          {errors.mealsPerDay}
        </Text>
      ) : null}
      <Chips
        layout="list"
        label={t('onboarding:diet.budget')}
        options={opts(BUDGETS, 'diet.budgets', true)}
        value={draft.budget}
        onChange={(budget) => onChange({ ...draft, budget })}
        error={errors.budget}
      />
      <TextField
        label={t('onboarding:diet.monthlyFoodBudgetInr')}
        helper={t('onboarding:diet.monthlyBudgetHelp')}
        value={draft.monthlyFoodBudgetInr}
        onChangeText={(monthlyFoodBudgetInr) => onChange({ ...draft, monthlyFoodBudgetInr })}
        keyboardType="number-pad"
        inputMode="numeric"
        suffix="₹"
        maxLength={6}
        error={errors.monthlyFoodBudgetInr}
      />
      <Chips
        label={t('onboarding:diet.region')}
        options={opts(REGIONS, 'diet.regions')}
        value={draft.region}
        onChange={(region) => onChange({ ...draft, region: region === draft.region ? undefined : region })}
        error={errors.region}
      />
    </>
  );
}

function Lifestyle({ draft, onChange, errors }: FormProps<Drafts['lifestyle']>) {
  const { t } = useTranslation(['onboarding', 'common']);
  const stressLevels = [1, 2, 3, 4, 5].map((v) => ({ value: v, label: t(`onboarding:lifestyle.stress.${v}`) }));
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Stepper
          label={t('onboarding:lifestyle.sleepHours')}
          value={draft.sleepHours}
          step={0.5}
          min={LIMITS.sleepHours.min}
          max={LIMITS.sleepHours.max}
          unit={t('onboarding:lifestyle.hours')}
          onChange={(sleepHours) => onChange({ ...draft, sleepHours: draft.sleepHours === null ? 7 : sleepHours })}
        />
        <Stepper
          label={t('onboarding:lifestyle.waterLitresBaseline')}
          value={draft.waterLitresBaseline}
          step={0.25}
          min={LIMITS.waterLitres.min}
          max={LIMITS.waterLitres.max}
          unit={t('onboarding:lifestyle.litres')}
          onChange={(w) => onChange({ ...draft, waterLitresBaseline: draft.waterLitresBaseline === null ? 2 : w })}
        />
      </View>
      {errors.sleepHours || errors.waterLitresBaseline ? (
        <Text variant="caption" color="danger">
          {errors.sleepHours ?? errors.waterLitresBaseline}
        </Text>
      ) : null}
      <Chips
        layout="list"
        label={t('onboarding:lifestyle.stressLevel')}
        options={stressLevels}
        value={draft.stressLevel ?? undefined}
        onChange={(stressLevel) => onChange({ ...draft, stressLevel })}
        error={errors.stressLevel}
      />
    </>
  );
}

const FORMS: { [S in StepId]: (p: FormProps<Drafts[S]>) => React.ReactElement } = {
  basics: Basics,
  body: Body,
  goal: Goal,
  activity: Activity,
  workout: Workout,
  diet: Diet,
  lifestyle: Lifestyle,
};
