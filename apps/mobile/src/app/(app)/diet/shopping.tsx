import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet } from 'react-native';
import { Button, Card, Chips, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { shoppingAmount } from '@/features/nutrition/labels';
import { useCurrentMealPlan, useShoppingList } from '@/features/nutrition/queries';
import { localDate } from '@/lib/dates';
import { storage } from '@/lib/storage';
import { useTheme } from '@/theme/ThemeProvider';

type Range = 'week' | 'rest';

/** Raw ingredients for the plan, grouped by category; ticks are kept on this phone; share as text. */
export default function ShoppingScreen() {
  const { t, i18n } = useTranslation(['nutrition', 'common']);
  const { colors } = useTheme();
  const lang = i18n.language;
  const planQ = useCurrentMealPlan();
  const plan = planQ.data?.plan ?? null;
  const today = localDate();
  const [range, setRange] = useState<Range>('week');
  const from = range === 'rest' && plan && today > plan.weekStart && today <= plan.weekEnd ? today : null;
  const list = useShoppingList(plan?.id ?? null, from, null);
  const storeKey = plan ? `nutrix.nutrition.shopping.${plan.id}` : null;
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!storeKey) return;
    let alive = true;
    void storage.get<Record<string, boolean>>(storeKey).then((v) => {
      if (alive && v) setChecked(v);
    });
    return () => {
      alive = false;
    };
  }, [storeKey]);

  const toggle = (foodId: string) => {
    const next = { ...checked, [foodId]: !checked[foodId] };
    setChecked(next);
    if (storeKey) void storage.set(storeKey, next);
  };

  const share = () => {
    if (!list.data) return;
    const lines = [t('shopping.shareTitle')];
    for (const g of list.data.groups) {
      lines.push('', t(`categories.${g.category}`));
      for (const it of g.items)
        lines.push(`${checked[it.foodId] ? '✓' : '•'} ${it.name} — ${shoppingAmount(it.grams, lang)}`);
    }
    void Share.share({ message: lines.join('\n') });
  };

  return (
    <Screen refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      <Stack.Screen options={{ title: t('shopping.title') }} />
      {!plan ? (
        planQ.isError ? (
          <ErrorState error={planQ.error} onRetry={() => void planQ.refetch()} />
        ) : (
          <Loading />
        )
      ) : (
        <>
          <Chips
            options={[
              { value: 'week' as const, label: t('shopping.week') },
              { value: 'rest' as const, label: t('shopping.rest') },
            ]}
            value={range}
            onChange={setRange}
          />
          <Text variant="caption" color="textMuted">
            {t('shopping.explain')}
          </Text>
          {list.isPending ? (
            <Loading />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : list.data.groups.length === 0 ? (
            <Notice tone="info">{t('shopping.empty')}</Notice>
          ) : (
            <>
              <Button title={t('shopping.share')} variant="secondary" onPress={share} />
              {list.data.groups.map((g) => (
                <Card key={g.category}>
                  <Text variant="heading">{t(`categories.${g.category}`)}</Text>
                  {g.items.map((it) => {
                    const on = !!checked[it.foodId];
                    return (
                      <Pressable
                        key={it.foodId}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={`${it.name}, ${shoppingAmount(it.grams, lang)}`}
                        onPress={() => toggle(it.foodId)}
                        style={[styles.row, { borderColor: colors.border }]}
                      >
                        <Ionicons
                          name={on ? 'checkbox' : 'square-outline'}
                          size={24}
                          color={on ? colors.primary : colors.textMuted}
                        />
                        <Text
                          style={[{ flex: 1 }, on && { textDecorationLine: 'line-through', color: colors.textMuted }]}
                        >
                          {it.name}
                        </Text>
                        <Text variant="label">{shoppingAmount(it.grams, lang)}</Text>
                      </Pressable>
                    );
                  })}
                </Card>
              ))}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth },
});
