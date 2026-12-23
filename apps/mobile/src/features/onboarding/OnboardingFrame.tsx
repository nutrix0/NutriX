import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Divider, Notice, ProgressBar, Screen, Text } from '@/components/ui';

export interface OnboardingFrameProps {
  /** 1-based position in the flow and the flow length (steps + health + summary). */
  position: number;
  total: number;
  title: string;
  why?: string | undefined;
  optional?: boolean;
  children: ReactNode;
  footer: ReactNode;
}

export function OnboardingFrame({ position, total, title, why, optional, children, footer }: OnboardingFrameProps) {
  const { t } = useTranslation('onboarding');
  return (
    <Screen edges={['top', 'bottom']} footer={footer}>
      <View style={{ gap: 10 }}>
        <Text variant="overline" color="accent">
          {t('flow.stepOf', { n: position, total })}
          {optional ? ` · ${t('flow.optional')}` : ''}
        </Text>
        <ProgressBar tone="accent" value={position / total} label={t('flow.stepOf', { n: position, total })} />
      </View>
      <View style={{ gap: 12 }}>
        <Text variant="title">{title}</Text>
        <Divider accent />
      </View>
      {why ? <Notice title={t('flow.whyWeAsk')}>{why}</Notice> : null}
      <View style={{ gap: 20 }}>{children}</View>
    </Screen>
  );
}
