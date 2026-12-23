import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Chips, Screen, Text } from '@/components/ui';
import { currentLanguage, setLanguage, type AppLanguage } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';

export default function Welcome() {
  const { t, i18n } = useTranslation('auth');
  const { colors, radius } = useTheme();
  const points = t('welcome.points', { returnObjects: true }) as string[];
  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <>
          <Button title={t('welcome.createAccount')} onPress={() => router.push('/register')} />
          <Button title={t('welcome.signIn')} variant="secondary" onPress={() => router.push('/login')} />
        </>
      }
    >
      <View style={styles.langRow}>
        <Chips<AppLanguage>
          label={t('welcome.language')}
          value={i18n.language === 'hi' ? 'hi' : currentLanguage()}
          onChange={(l) => void setLanguage(l)}
          options={[
            { value: 'en', label: t('common:language.en') },
            { value: 'hi', label: t('common:language.hi') },
          ]}
        />
      </View>
      <View style={styles.hero}>
        <View style={[styles.logo, { backgroundColor: colors.primary, borderRadius: radius.lg }]}>
          <Ionicons name="leaf" size={44} color={colors.onPrimary} />
        </View>
        <Text variant="display" align="center">
          {t('common:appName')}
        </Text>
        <Text variant="heading" color="textMuted" align="center">
          {t('welcome.tagline')}
        </Text>
      </View>
      <View style={styles.points}>
        {points.map((p) => (
          <View key={p} style={styles.point}>
            <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
            <Text style={styles.flex}>{p}</Text>
          </View>
        ))}
      </View>
      <Text variant="caption" color="textMuted" align="center">
        {t('welcome.adultsOnly')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  langRow: { alignItems: 'flex-end' },
  hero: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  logo: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  points: { gap: 14 },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  flex: { flex: 1 },
});
