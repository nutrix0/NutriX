import { router } from 'expo-router';
import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { adDecision, adSession, watchAdSession } from '../ads';
import { useAdsConfig } from '../adsConfig';
import { useAdsConsent } from '../consent';
import { useEntitlement } from '../entitlement';
import { loadMobileAds } from '../native/modules';
import { useConsents } from '@/features/profile/hooks';
import { storeRuntime } from '../runtime';
import type { AdScreen } from '../types';

/** Your AdMob banner unit (overrides Google's test unit when the server config has none). */
const envBannerUnit = process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID;

/**
 * One ad on an allowed screen, clearly labelled, with a quiet "Remove ads" link. Renders nothing at all on the
 * web, in Expo Go, for premium users, without consent, or past the session's frequency caps.
 */
export function AdSlot({ screen }: { screen: AdScreen }) {
  const runtime = storeRuntime();
  if (runtime !== 'native') return null;
  return <NativeAdSlot screen={screen} />;
}

function NativeAdSlot({ screen }: { screen: AdScreen }) {
  const { t } = useTranslation('billing');
  const { colors, radius, spacing } = useTheme();
  const slotId = useId();
  const { known, adFree } = useEntitlement();
  const eligible = known && !adFree;
  const config = useAdsConfig(eligible);
  const consent = useAdsConsent(eligible && config.data?.enabled === true);
  const consents = useConsents();
  const [failed, setFailed] = useState(false);
  const mod = loadMobileAds();

  const decision = adDecision({
    screen,
    runtime: 'native',
    entitlementKnown: known,
    adFree,
    config: config.data,
    consent: consent.data ?? null,
    appAllowsPersonalised: consents.data?.some((c) => c.purpose === 'personalized_ads' && c.granted) ?? false,
    testBannerUnit: mod?.TestIds.ADAPTIVE_BANNER ?? '',
    envBannerUnit: envBannerUnit || undefined,
  });
  const frequency = config.data?.frequency;
  const ticket = useSyncExternalStore(adSession.subscribe, () => adSession.ticket(slotId));

  useEffect(() => {
    if (!decision.show || !frequency) return;
    watchAdSession();
    adSession.request(screen, slotId, Date.now(), frequency);
    return () => adSession.release(slotId);
  }, [decision.show, frequency, slotId, screen]);

  if (!mod || !decision.show || ticket !== 'granted' || failed) return null;
  const { BannerAd, BannerAdSize } = mod;

  return (
    <View
      style={[styles.wrap, { borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm }]}
      accessibilityLabel={t('ads.label')}
    >
      <View style={styles.row}>
        <Text variant="caption" color="textMuted">
          {t('ads.label')}
        </Text>
        <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/premium')}>
          <Text variant="caption" color="primary">
            {t('ads.remove')}
          </Text>
        </Pressable>
      </View>
      <BannerAd
        unitId={decision.unitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: decision.nonPersonalized }}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderWidth: StyleSheet.hairlineWidth, gap: 6, alignItems: 'center', overflow: 'hidden' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' },
});
