import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

const call = (n: string) => {
  // Web has no dialer; tel: links still open the system handler where one exists.
  void Linking.openURL(Platform.OS === 'web' ? `tel:${n}` : `tel:${n}`);
};

/** A fixed safety response (no model involved), with tappable helplines. Calm, not alarming. */
export function SafetyReply({ content, category }: { content: string; category: string }) {
  const { t } = useTranslation('coach');
  const { colors, radius, spacing } = useTheme();
  const mental = category === 'self_harm' || category === 'eating_disorder';
  return (
    <View
      accessibilityRole="summary"
      style={[
        styles.box,
        { backgroundColor: colors.infoSoft, borderColor: colors.info, borderRadius: radius.lg, padding: spacing.lg },
      ]}
    >
      <Text variant="label" style={{ color: colors.info }}>
        {t('safety.title')}
      </Text>
      <Text>{content}</Text>
      <View style={styles.actions}>
        {mental ? <Button title={t('safety.teleManas')} onPress={() => call('14416')} /> : null}
        <Button title={t('safety.emergency')} variant={mental ? 'secondary' : 'primary'} onPress={() => call('112')} />
      </View>
      {!mental ? (
        <Text variant="caption" color="textMuted">
          {t('safety.doctor')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, gap: 10, alignSelf: 'stretch' },
  actions: { gap: 8 },
});
