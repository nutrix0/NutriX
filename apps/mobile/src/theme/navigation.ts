import type { TextStyle, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fontFamilyFor } from './fonts';
import { useTheme } from './ThemeProvider';

/** Shared header look for every stack: cream bar, serif title, no shadow. */
export function useHeaderOptions() {
  const { colors, fontScale } = useTheme();
  const { i18n } = useTranslation();
  const hi = i18n.language === 'hi';
  return {
    // Screens set their own titles once loaded; never show a raw route name meanwhile.
    title: '',
    headerStyle: { backgroundColor: colors.background } as ViewStyle,
    headerTintColor: colors.text,
    headerShadowVisible: false,
    headerTitleStyle: {
      fontFamily: fontFamilyFor('heading', hi ? 'devanagari' : 'latin'),
      fontSize: (hi ? 18 : 22) * fontScale,
      color: colors.text,
    } as TextStyle,
    headerBackTitleStyle: { fontFamily: fontFamilyFor('label', hi ? 'devanagari' : 'latin'), fontSize: 15 * fontScale },
    contentStyle: { backgroundColor: colors.background } as ViewStyle,
  };
}
