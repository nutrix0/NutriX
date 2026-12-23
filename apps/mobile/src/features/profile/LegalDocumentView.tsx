import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Card, ErrorState, Loading, Notice, Text } from '@/components/ui';
import { currentLanguage } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { useLegalDocument, type LegalDoc } from './hooks';
import { parseMarkdown, type Block, type Inline } from './markdown';

function Rich({
  parts,
  variant = 'body',
}: {
  parts: Inline[];
  variant?: 'body' | 'caption' | 'title' | 'heading' | 'label';
}) {
  return (
    <Text variant={variant}>
      {parts.map((p, i) =>
        p.bold ? (
          <Text key={i} variant={variant} style={{ fontWeight: '700' }}>
            {p.text}
          </Text>
        ) : (
          p.text
        ),
      )}
    </Text>
  );
}

function BlockView({ block }: { block: Block }) {
  const { colors, radius, spacing } = useTheme();
  switch (block.type) {
    case 'heading':
      return (
        <Rich parts={block.text} variant={block.level === 1 ? 'title' : block.level === 2 ? 'heading' : 'label'} />
      );
    case 'paragraph':
      return <Rich parts={block.text} />;
    case 'quote':
      return (
        <View
          style={[
            styles.quote,
            { borderLeftColor: colors.warning, backgroundColor: colors.warningSoft, borderRadius: radius.sm },
          ]}
        >
          <Rich parts={block.text} variant="caption" />
        </View>
      );
    case 'list':
      return (
        <View style={{ gap: spacing.xs }}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.item}>
              <Text>{block.ordered ? `${i + 1}.` : '•'}</Text>
              <View style={styles.flex}>
                <Rich parts={item} />
              </View>
            </View>
          ))}
        </View>
      );
    case 'table':
      // Tables become one card per row ("Column: value"), which reads well on a phone and with TalkBack.
      return (
        <View style={{ gap: spacing.sm }}>
          {block.rows.map((row, r) => (
            <Card key={r} tone="soft">
              {row.map((cell, c) => (
                <View key={c} style={{ gap: 2 }}>
                  <Text variant="caption" color="textMuted">
                    {block.header[c]?.map((h) => h.text).join('') ?? ''}
                  </Text>
                  <Rich parts={cell} />
                </View>
              ))}
            </Card>
          ))}
        </View>
      );
  }
}

export function LegalDocumentView({ doc }: { doc: LegalDoc }) {
  const { t } = useTranslation('auth');
  const query = useLegalDocument(doc);
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const d = query.data;
  return (
    <View style={{ gap: 12 }}>
      <Text variant="caption" color="textMuted">
        {t('legal.version', { version: d.version })}
        {d.status === 'draft' ? ` · ${t('legal.draft')}` : ''}
      </Text>
      {d.locale !== currentLanguage() ? <Notice tone="info">{t('legal.inEnglish')}</Notice> : null}
      {parseMarkdown(d.content).map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  quote: { borderLeftWidth: 4, padding: 12 },
  item: { flexDirection: 'row', gap: 8, paddingLeft: 4 },
  flex: { flex: 1 },
});
