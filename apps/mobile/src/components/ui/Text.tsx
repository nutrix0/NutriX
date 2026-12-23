import { StyleSheet, Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { DEVANAGARI_SERIF_SCALE, fontFamilyFor, hasDevanagari, toWeight } from '@/theme/fonts';
import { maxMultiplierFor } from '@/theme/fontScale';
import { useTheme } from '@/theme/ThemeProvider';
import { SERIF_VARIANTS, typography as baseTypography, type ColorName, type TextVariant } from '@/theme/tokens';

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: ColorName;
  align?: 'left' | 'center' | 'right';
  /**
   * Announce it as a heading. Serif roles are headings by default; pass false for values set in a
   * serif (a stat, a stepper's number), so screen readers don't list "1,480 kcal" or "−" as headings.
   */
  heading?: boolean;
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
export function Text({
  variant = 'body',
  color = 'text',
  align,
  style,
  children,
  maxFontSizeMultiplier,
  heading,
  ...rest
}: TextProps) {
  const { colors, fontScale } = useTheme();
  const { i18n } = useTranslation();
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const text = plainText(children);
  const devanagari = text !== null ? hasDevanagari(text) : i18n.language === 'hi';
  // Base (unscaled) role sizes; scaling for the user's text size happens below.
  const role = baseTypography[variant];
  const serif = SERIF_VARIANTS.includes(variant);
  const scale = devanagari && serif ? DEVANAGARI_SERIF_SCALE : 1;
  const { fontWeight, fontFamily, fontSize: ownSize, lineHeight: ownLine, ...restStyle } = flat;
  const baseSize = typeof ownSize === 'number' ? ownSize : role.fontSize * scale;
  const baseLine =
    typeof ownLine === 'number' ? ownLine : Math.round(role.lineHeight * (devanagari ? Math.max(scale, 1) * 1.08 : 1));
  // Native: the OS scales by its font size setting up to this cap. Web: the same cap on the browser's text size.
  const maxMultiplier = maxFontSizeMultiplier ?? maxMultiplierFor(baseSize);
  const webFactor = Math.min(fontScale, maxMultiplier);
  // Text without a letter (a number, "−", "—") is never a heading.
  const isHeading = heading ?? (serif && (text === null || /\p{L}/u.test(text)));
  return (
    <RNText
      accessibilityRole={isHeading ? 'header' : undefined}
      maxFontSizeMultiplier={maxMultiplier}
      style={[
        {
          fontSize: baseSize * webFactor,
          lineHeight: Math.ceil(baseLine * webFactor),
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
