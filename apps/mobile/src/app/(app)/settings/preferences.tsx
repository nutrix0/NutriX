import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { Chips, Notice, Screen, Text } from '@/components/ui';
import { useUpdateMe } from '@/features/profile/hooks';
import { currentLanguage, setLanguage, type AppLanguage } from '@/i18n';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';

export default function Preferences() {
  const { t } = useTranslation('profile');
  const { state } = useAuth();
  const { preference, setPreference } = useTheme();
  const update = useUpdateMe();
  const user = state.status === 'signedIn' ? state.user : null;

  const changeLanguage = async (locale: AppLanguage) => {
    const previous = currentLanguage();
    await setLanguage(locale);
    update.mutate({ locale }, { onError: () => void setLanguage(previous) });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t('preferences.title') }} />
      <Chips<AppLanguage>
        label={t('preferences.language')}
        value={currentLanguage()}
        onChange={(l) => void changeLanguage(l)}
        options={[
          { value: 'en', label: t('common:language.en') },
          { value: 'hi', label: t('common:language.hi') },
        ]}
      />
      <Text variant="caption" color="textMuted">
        {t('preferences.languageHint')}
      </Text>
      <Chips<ThemePreference>
        label={t('preferences.theme')}
        value={preference}
        onChange={setPreference}
        options={[
          { value: 'system', label: t('preferences.themeSystem') },
          { value: 'light', label: t('preferences.themeLight') },
          { value: 'dark', label: t('preferences.themeDark') },
        ]}
      />
      <Chips<'metric' | 'imperial'>
        label={t('preferences.units')}
        value={user?.units}
        onChange={(units) => update.mutate({ units })}
        layout="list"
        options={[
          { value: 'metric', label: t('preferences.unitsMetric') },
          { value: 'imperial', label: t('preferences.unitsImperial') },
        ]}
      />
      {update.isError ? <Notice tone="danger">{t('preferences.saveFailed')}</Notice> : null}
      {update.isSuccess && !update.isPending ? (
        <Text variant="caption" color="primary" accessibilityLiveRegion="polite">
          {t('preferences.saved')}
        </Text>
      ) : null}
    </Screen>
  );
}
