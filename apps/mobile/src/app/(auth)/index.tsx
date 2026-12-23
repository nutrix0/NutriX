import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Text } from '@/components/ui';
import { currentLanguage, setLanguage, type AppLanguage } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { CONTENT_MAX_WIDTH } from '@/theme/tokens';
import { DeletionRequestedNotice } from '@/features/privacy/components/DeletionNotices';

const COLUMN =
  Platform.OS === 'web' ? { width: '100%' as const, maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' as const } : null;

/** Decorative concentric rings (pure views: no image assets to license). */
function Rings({ color }: { color: string }) {
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {[520, 400, 280].map((size, i) => (
        <View
          key={size}
          style={{
            position: 'absolute',
            top: -size / 3,
            right: -size / 3,
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 1,
            borderColor: color,
            opacity: 0.18 + i * 0.08,
          }}
        />
      ))}
    </View>
  );
}

function LanguageSwitch() {
  const { t, i18n } = useTranslation('auth');
  const { colors, radius } = useTheme();
  const value: AppLanguage = i18n.language === 'hi' ? 'hi' : currentLanguage();
  const options: { value: AppLanguage; label: string }[] = [
    { value: 'en', label: 'EN' },
    { value: 'hi', label: 'हिन्दी' },
  ];
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('welcome.language')}
      style={[styles.switch, { borderColor: 'rgba(244,237,223,0.35)', borderRadius: radius.pill }]}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={t(`common:language.${o.value}`)}
            onPress={() => void setLanguage(o.value)}
            hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
            style={[
              styles.switchItem,
              { borderRadius: radius.pill, backgroundColor: on ? colors.onInverse : 'transparent' },
            ]}
          >
            <Text variant="label" style={{ color: on ? colors.inverse : colors.onInverse }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Welcome() {
  const { t } = useTranslation('auth');
  const { colors } = useTheme();
  const points = t('welcome.points', { returnObjects: true }) as string[];
  return (
    <LinearGradient colors={['#1F3A2C', '#132019', '#0B120E']} locations={[0, 0.55, 1]} style={styles.flex}>
      <Rings color={colors.inverseAccent} />
      <SafeAreaView edges={['top', 'bottom']} style={styles.flex}>
        <ScrollView contentContainerStyle={[styles.content, COLUMN]}>
          <View style={styles.top}>
            <Text variant="overline" style={{ color: colors.inverseAccent }}>
              {t('welcome.kicker')}
            </Text>
            <LanguageSwitch />
          </View>

          <DeletionRequestedNotice />

          <View style={styles.hero}>
            {/* The wordmark is a logo: it keeps its size so it stays on one line. */}
            <Text variant="display" maxFontSizeMultiplier={1} style={[styles.wordmark, { color: colors.onInverse }]}>
              {t('common:appName')}
            </Text>
            <View style={[styles.rule, { backgroundColor: colors.inverseAccent }]} />
            <Text variant="title" style={[styles.tagline, { color: colors.onInverse }]}>
              {t('welcome.tagline')}
            </Text>
          </View>

          <View style={styles.points}>
            {points.map((p, i) => (
              <View key={p} style={styles.point}>
                <Text variant="heading" style={[styles.index, { color: colors.inverseAccent }]}>
                  {String(i + 1).padStart(2, '0')}
                </Text>
                <Text style={[styles.flex, { color: colors.onInverseMuted }]}>{p}</Text>
              </View>
            ))}
          </View>

          <View style={styles.actions}>
            <Button title={t('welcome.createAccount')} variant="accent" onPress={() => router.push('/register')} />
            <Button title={t('welcome.signIn')} variant="onDark" onPress={() => router.push('/login')} />
            <Text variant="caption" align="center" style={{ color: colors.onInverseMuted }}>
              {t('welcome.adultsOnly')}
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 28, paddingTop: 20, paddingBottom: 28, gap: 36 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switch: { flexDirection: 'row', borderWidth: 1, padding: 3 },
  switchItem: { paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
  hero: { gap: 18, marginTop: 40 },
  wordmark: { fontSize: 72, lineHeight: 76, letterSpacing: -1.5 },
  rule: { width: 56, height: 2, borderRadius: 1 },
  tagline: { fontSize: 30, lineHeight: 36 },
  points: { gap: 18 },
  point: { flexDirection: 'row', gap: 16, alignItems: 'baseline' },
  index: { minWidth: 30 },
  actions: { gap: 12, marginTop: 'auto' },
});
