import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card, Chips, Notice, Text, TextField, type ChipOption } from '@/components/ui';
import {
  anyReadinessYes,
  INJURY_NOTE_MAX,
  NOTE_MAX,
  toggleInjury,
  type HealthDraft,
  type Questionnaire,
} from './forms';

export interface HealthFormProps {
  questionnaire: Questionnaire;
  draft: HealthDraft;
  onChange: (d: HealthDraft) => void;
  errors: Record<string, string>;
  /** Hide pregnancy questions when the user said "male" for calculations. */
  showPregnancy: boolean;
}

/** The health questionnaire. Question text comes from the server; option labels are localised here. */
export function HealthForm({ questionnaire: q, draft, onChange, errors, showPregnancy }: HealthFormProps) {
  const { t } = useTranslation(['health', 'common']);
  const yesNo: ChipOption<'yes' | 'no'>[] = [
    { value: 'no', label: t('health:no') },
    { value: 'yes', label: t('health:yes') },
  ];
  const label = (group: string, id: string) => t(`health:${group}.${id}`, { defaultValue: id.replace(/_/g, ' ') });
  const opts = <T extends string>(group: string, items: readonly { id: string }[]): ChipOption<T>[] =>
    items.map((i) => ({ value: i.id as T, label: label(group, i.id) }));

  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 12 }}>
        <Text variant="heading">{t('health:sections.readiness')}</Text>
        <Text variant="caption" color="textMuted">
          {t('health:sections.readinessHelp')}
        </Text>
        {errors.readiness ? <Notice tone="danger">{errors.readiness}</Notice> : null}
        {q.readiness.map((r) => {
          const v = draft.readiness[r.id];
          return (
            <Card key={r.id}>
              <Text>{r.text}</Text>
              <Chips
                options={yesNo}
                value={v === null || v === undefined ? undefined : v ? 'yes' : 'no'}
                onChange={(a) => onChange({ ...draft, readiness: { ...draft.readiness, [r.id]: a === 'yes' } })}
              />
            </Card>
          );
        })}
      </View>

      <Chips
        multiple
        label={t('health:sections.conditions')}
        options={opts<HealthDraft['conditions'][number]>('conditions', q.conditions)}
        value={draft.conditions}
        onChange={(conditions) => onChange({ ...draft, conditions })}
      />
      <Text variant="caption" color="textMuted">
        {t('health:sections.noneHelp')}
      </Text>

      <Chips
        multiple
        label={t('health:sections.medications')}
        options={opts<HealthDraft['medications'][number]>('medications', q.medications)}
        value={draft.medications}
        onChange={(medications) => onChange({ ...draft, medications })}
      />

      <View style={{ gap: 12 }}>
        <Chips
          multiple
          label={t('health:sections.injuries')}
          options={opts<HealthDraft['injuries'][number]['area']>('injuryAreas', q.injuryAreas)}
          value={draft.injuries.map((i) => i.area)}
          onChange={(areas) => {
            // Chips reports the full new selection; apply the single toggled area.
            const before = draft.injuries.map((i) => i.area);
            const toggled = areas.find((a) => !before.includes(a)) ?? before.find((a) => !areas.includes(a));
            if (toggled) onChange({ ...draft, injuries: toggleInjury(draft, toggled) });
          }}
        />
        {draft.injuries.map((inj) => (
          <Card key={inj.area} tone="soft">
            <Text variant="label">{label('injuryAreas', inj.area)}</Text>
            <Chips
              options={[
                { value: 'current', label: t('health:injury.current') },
                { value: 'past', label: t('health:injury.past') },
              ]}
              value={inj.current ? 'current' : 'past'}
              onChange={(v) =>
                onChange({
                  ...draft,
                  injuries: draft.injuries.map((i) => (i.area === inj.area ? { ...i, current: v === 'current' } : i)),
                })
              }
            />
            <TextField
              label={t('health:injury.note')}
              value={inj.note}
              maxLength={INJURY_NOTE_MAX}
              onChangeText={(note) =>
                onChange({ ...draft, injuries: draft.injuries.map((i) => (i.area === inj.area ? { ...i, note } : i)) })
              }
              error={errors[`injuries.${inj.area}`]}
            />
          </Card>
        ))}
      </View>

      {showPregnancy ? (
        <Chips
          layout="list"
          label={t('health:sections.pregnancy')}
          options={opts<HealthDraft['pregnancy']>('pregnancy', q.pregnancy)}
          value={draft.pregnancy}
          onChange={(pregnancy) => onChange({ ...draft, pregnancy })}
        />
      ) : null}

      {anyReadinessYes(draft) || draft.conditions.length > 0 ? (
        <Card tone="primary">
          <Text variant="label">{t('health:sections.clearance')}</Text>
          <Chips
            multiple
            options={[{ value: 'cleared', label: q.doctorClearance.text }]}
            value={draft.doctorClearance ? ['cleared'] : []}
            onChange={(v) => onChange({ ...draft, doctorClearance: v.includes('cleared') })}
            layout="list"
          />
          <Text variant="caption" color="textMuted">
            {t('health:sections.clearanceHelp')}
          </Text>
        </Card>
      ) : null}

      <TextField
        label={t('health:sections.otherNotes')}
        helper={t('health:sections.otherNotesHelp')}
        value={draft.otherNotes}
        onChangeText={(otherNotes) => onChange({ ...draft, otherNotes })}
        multiline
        maxLength={NOTE_MAX}
        style={{ minHeight: 88, textAlignVertical: 'top' }}
        error={errors.otherNotes}
      />
    </View>
  );
}
