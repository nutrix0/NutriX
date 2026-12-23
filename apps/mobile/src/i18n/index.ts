import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { queryClient } from '@/api/query';
import { storage } from '@/lib/storage';
import enAuth from './locales/en/auth.json';
import enBilling from './locales/en/billing.json';
import enCoach from './locales/en/coach.json';
import enCommon from './locales/en/common.json';
import enHealth from './locales/en/health.json';
import enHome from './locales/en/home.json';
import enNutrition from './locales/en/nutrition.json';
import enOnboarding from './locales/en/onboarding.json';
import enProfile from './locales/en/profile.json';
import enProgress from './locales/en/progress.json';
import enSupport from './locales/en/support.json';
import enTargets from './locales/en/targets.json';
import enWorkouts from './locales/en/workouts.json';
import hiAuth from './locales/hi/auth.json';
import hiBilling from './locales/hi/billing.json';
import hiCoach from './locales/hi/coach.json';
import hiCommon from './locales/hi/common.json';
import hiHealth from './locales/hi/health.json';
import hiHome from './locales/hi/home.json';
import hiNutrition from './locales/hi/nutrition.json';
import hiOnboarding from './locales/hi/onboarding.json';
import hiProfile from './locales/hi/profile.json';
import hiProgress from './locales/hi/progress.json';
import hiSupport from './locales/hi/support.json';
import hiTargets from './locales/hi/targets.json';
import hiWorkouts from './locales/hi/workouts.json';

export type AppLanguage = 'en' | 'hi';
export const NAMESPACES = [
  'common',
  'auth',
  'onboarding',
  'health',
  'home',
  'targets',
  'workouts',
  'nutrition',
  'coach',
  'profile',
  'progress',
  'billing',
  'support',
] as const;
const KEY = 'nutrix.language';

export const resources = {
  en: {
    common: enCommon,
    auth: enAuth,
    onboarding: enOnboarding,
    health: enHealth,
    home: enHome,
    targets: enTargets,
    workouts: enWorkouts,
    nutrition: enNutrition,
    coach: enCoach,
    profile: enProfile,
    progress: enProgress,
    billing: enBilling,
    support: enSupport,
  },
  hi: {
    common: hiCommon,
    auth: hiAuth,
    onboarding: hiOnboarding,
    health: hiHealth,
    home: hiHome,
    targets: hiTargets,
    workouts: hiWorkouts,
    nutrition: hiNutrition,
    coach: hiCoach,
    profile: hiProfile,
    progress: hiProgress,
    billing: hiBilling,
    support: hiSupport,
  },
} as const;

function deviceLanguage(): AppLanguage {
  return getLocales()[0]?.languageCode === 'hi' ? 'hi' : 'en';
}

void i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage(),
  fallbackLng: 'en',
  defaultNS: 'common',
  ns: [...NAMESPACES],
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** Restores the saved language (call once at start-up). */
export async function restoreLanguage(): Promise<void> {
  const saved = await storage.get<AppLanguage>(KEY);
  if (saved && saved !== i18n.language) await i18n.changeLanguage(saved);
}

export async function setLanguage(lang: AppLanguage): Promise<void> {
  const changed = lang !== i18n.language;
  await i18n.changeLanguage(lang);
  await storage.set(KEY, lang);
  // Server text (plan notes, exercise names, step titles) is localized: refetch it.
  if (changed) void queryClient.invalidateQueries();
}

export const currentLanguage = (): AppLanguage => (i18n.language === 'hi' ? 'hi' : 'en');

export default i18n;
