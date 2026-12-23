import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, ProgressBar, Text } from '@/components/ui';
import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';
import { activeSession } from '../activeSession';
import { tap } from '../haptics';
import type { RestTimer } from '../session';

/** Rest countdown from an absolute end time, so it stays right after backgrounding or a restart. */
export function RestBanner({ rest }: { rest: RestTimer }) {
  const { t } = useTranslation('workouts');
  const { colors, radius } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  const buzzed = useRef<number | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const over = left === 0;
  useEffect(() => {
    if (over && buzzed.current !== rest.endsAt) {
      buzzed.current = rest.endsAt;
      tap('warning');
    }
  }, [over, rest.endsAt]);

  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityLabel={over ? t('session.restDone') : t('session.restLeft', { time: formatDuration(left) })}
      style={[styles.box, { backgroundColor: over ? colors.accentSoft : colors.primarySoft, borderRadius: radius.lg }]}
    >
      <View style={styles.row}>
        <Text variant="label" color={over ? 'accent' : 'primary'}>
          {over ? t('session.restDone') : t('session.rest')}
        </Text>
        {!over ? <Text variant="display">{formatDuration(left)}</Text> : null}
      </View>
      {!over ? (
        <ProgressBar
          value={rest.durationSec ? 1 - left / rest.durationSec : 1}
          label={t('session.restLeft', { time: formatDuration(left) })}
        />
      ) : null}
      <View style={styles.row}>
        {!over ? (
          <>
            <Button
              title={t('session.restSub')}
              size="sm"
              variant="secondary"
              onPress={() => activeSession.dispatch({ type: 'adjust_rest', deltaSec: -15 })}
            />
            <Button
              title={t('session.restAdd')}
              size="sm"
              variant="secondary"
              onPress={() => activeSession.dispatch({ type: 'adjust_rest', deltaSec: 15 })}
            />
          </>
        ) : null}
        <Button
          title={over ? t('common:actions.close') : t('session.restSkip')}
          size="sm"
          variant="ghost"
          onPress={() => activeSession.dispatch({ type: 'clear_rest' })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
