import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, ProgressBar, Text } from '@/components/ui';
import { tap } from '@/features/workouts/haptics';
import { formatNumber, fraction } from '../format';
import type { MergedDay } from '../merge';

export const WATER_AMOUNTS = [250, 500] as const;

/** Glass-at-a-time water logging with undo. No target number when a doctor guides fluid intake. */
export function WaterTracker({
  water,
  showTarget,
  onAdd,
  onUndo,
}: {
  water: MergedDay['water'];
  showTarget: boolean;
  onAdd: (ml: number) => void;
  onUndo: () => void;
}) {
  const { t, i18n } = useTranslation(['nutrition', 'common']);
  const lang = i18n.language;
  const target = showTarget ? water.targetMl : null;
  const last = water.entries[water.entries.length - 1];
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="water-outline" size={22} color="#2563A8" />
        <Text variant="heading" style={{ flex: 1 }}>
          {t('water.title')}
        </Text>
        <Text variant="label" accessibilityLabel={t('water.a11y', { ml: water.ml })}>
          {formatNumber(water.ml, lang)}
          {target ? ` / ${formatNumber(target, lang)}` : ''} {t('common:units.ml')}
        </Text>
      </View>
      {target ? <ProgressBar value={fraction(water.ml, target)} label={t('water.title')} /> : null}
      {!showTarget ? (
        <Text variant="caption" color="textMuted">
          {t('water.doctorGuided')}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {WATER_AMOUNTS.map((ml) => (
          <Button
            key={ml}
            title={t('water.add', { ml })}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => {
              tap('light', t('water.addedAnnounce', { ml }));
              onAdd(ml);
            }}
          />
        ))}
      </View>
      {last ? (
        <Button
          title={t('water.undo', { ml: last.ml })}
          variant="ghost"
          size="sm"
          accessibilityHint={t('water.undoHint')}
          onPress={onUndo}
        />
      ) : null}
    </Card>
  );
}
