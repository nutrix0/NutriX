import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { storage } from '@/lib/storage';
import { scaleTypography, useWebFontScale } from './fontScale';
import { chart, palette, radius, spacing, typography, type ChartColors, type Colors } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeValue {
  scheme: 'light' | 'dark';
  colors: Colors;
  chart: ChartColors;
  spacing: typeof spacing;
  radius: typeof radius;
  /** Type roles, scaled by the browser's text size on web (native scales text itself). */
  typography: typeof typography;
  /** Factor for explicit px font sizes outside `typography` (1 on native). */
  fontScale: number;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
}

const KEY = 'nutrix.theme';
const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>('system');
  const fontScale = useWebFontScale();

  useEffect(() => {
    void storage.get<ThemePreference>(KEY).then((p) => {
      if (p) setPref(p);
    });
  }, []);

  const value = useMemo<ThemeValue>(() => {
    const scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
    return {
      scheme,
      colors: palette[scheme],
      chart: chart[scheme],
      spacing,
      radius,
      typography: scaleTypography(typography, fontScale),
      fontScale,
      preference,
      setPreference: (p) => {
        setPref(p);
        void storage.set(KEY, p);
      },
    };
  }, [preference, system, fontScale]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}
