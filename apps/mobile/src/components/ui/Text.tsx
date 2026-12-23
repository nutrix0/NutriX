import { StyleSheet, Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { DEVANAGARI_SERIF_SCALE, fontFamilyFor, hasDevanagari, toWeight } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { SERIF_VARIANTS, type ColorName, type TextVariant } from '@/theme/tokens';

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: ColorName;
  align?: 'left' | 'center' | 'right';
}

/** Plain text of the children, when it is plain text (used to pick the script). */
function plainText(children: React.ReactNode): string | null {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children) && children.every((c) => typeof c === 'string' || typeof c === 'number')) {
    return children.join('');
  }
  return null;
}

/**
 * Text with the design system's type roles. The font family follows the role (serif headings,
 * sans body), the weight (a `fontWeight` in `style` picks the matching font file instead of
 * synthetic bold), and the script: Devanagari text — or any text while the app is in Hindi —
 * uses the Noto Devanagari families, which also cover Latin letters in mixed lines.
 */
export function Text({ variant = 'body', color = 'text', align, style, children, ...rest }: TextProps) {
  const { colors, typography } = useTheme();
  const { i18n } = useTranslation();
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const text = plainText(children);
  const devanagari = text !== null ? hasDevanagari(text) : i18n.language === 'hi';
  const role = typography[variant];
  const serif = SERIF_VARIANTS.includes(variant);
  const scale = devanagari && serif ? DEVANAGARI_SERIF_SCALE : 1;
  const { fontWeight, fontFamily, ...restStyle } = flat;
  const isHeading = serif;
  return (
    <RNText
      accessibilityRole={isHeading ? 'header' : undefined}
      maxFontSizeMultiplier={1.6}
      style={[
        {
          fontSize: role.fontSize * scale,
          lineHeight: Math.round(role.lineHeight * (devanagari ? Math.max(scale, 1) * 1.08 : 1)),
          letterSpacing: devanagari ? 0 : role.letterSpacing,
          fontFamily: fontFamily ?? fontFamilyFor(variant, devanagari ? 'devanagari' : 'latin', toWeight(fontWeight)),
          color: colors[color],
          textAlign: align,
          // Cormorant defaults to old-style figures ("1,510" reads as "1,5IO"); numbers must read plainly.
          fontVariant: serif && !devanagari ? LINING : undefined,
        },
        variant === 'overline' && !devanagari ? styles.upper : null,
        restStyle,
      ]}
      {...rest}
    >
      {children}
    </RNText>
  );
}

const LINING: ['lining-nums'] = ['lining-nums'];

const styles = StyleSheet.create({ upper: { textTransform: 'uppercase' } });
