import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, Chips, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { NutritionFacts } from '@/features/nutrition/components/NutritionFacts';
import { qualityText } from '@/features/nutrition/labels';
import { useFoodDetail } from '@/features/nutrition/queries';

/** Food or recipe: servings with nutrition (±), data source, badges, ingredients and method. */
export default function FoodDetailScreen() {
  const { t } = useTranslation(['nutrition', 'common']);
  const { idOrSlug } = useLocalSearchParams<{ idOrSlug: string }>();
  const q = useFoodDetail(idOrSlug ?? null);
  const [servingKey, setServingKey] = useState<string | null>(null);

  if (q.isPending) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('item.title') }} />
        <Loading />
      </Screen>
    );
  }
  if (q.isError) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('item.title') }} />
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </Screen>
    );
  }
  const item = q.data;
  const serving =
    item.servings.find((s) => s.key === servingKey) ?? item.servings.find((s) => s.default) ?? item.servings[0];
  const badges = [
    t(`diet.${item.dietType}`),
    item.jainFriendly ? t('item.jain') : null,
    ...item.allergens.map((a) => t('item.contains', { allergen: t(`allergens.${a}`) })),
  ].filter(Boolean) as string[];

  return (
    <Screen>
      <Stack.Screen options={{ title: item.name }} />
      <Text variant="title">{item.name}</Text>
      <Text color="textMuted">{badges.join(' · ')}</Text>
      {item.safeForUser === false ? (
        <Notice tone="warning" title={t('item.notSuitable')}>
          {item.reasons.map((r) => r.message).join('; ') || t('item.notSuitableBody')}
        </Notice>
      ) : null}

      <Card>
        {item.servings.length > 1 ? (
          <Chips
            label={t('log.serving')}
            options={item.servings.map((s) => ({ value: s.key, label: s.label }))}
            value={serving?.key}
            onChange={setServingKey}
          />
        ) : serving ? (
          <Text variant="label">{serving.label}</Text>
        ) : null}
        {serving ? <NutritionFacts nutrients={serving.nutrients} uncertaintyPct={item.uncertaintyPct} /> : null}
        <Text variant="caption" color="textMuted">
          {t('item.per100g')}:{' '}
          {[
            item.per100g.kcal !== null ? `${Math.round(item.per100g.kcal)} kcal` : null,
            t('entry.protein', { g: item.per100g.proteinG }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        <Text variant="caption" color="textMuted">
          {qualityText(t, item.quality.source, item.quality.grade)} · ±{item.uncertaintyPct}%
        </Text>
        {item.reference ? (
          <Text variant="caption" color="textMuted">
            {item.reference}
          </Text>
        ) : null}
      </Card>

      {item.recipe ? (
        <>
          <Card>
            <Text variant="heading">{t('item.ingredients')}</Text>
            <Text variant="caption" color="textMuted">
              {t('item.makes', { servings: item.recipe.yieldServings, minutes: item.recipe.prepMinutes })}
            </Text>
            {item.recipe.ingredients.map((ing) => (
              <Text key={ing.foodId}>
                • {ing.name ?? ing.slug ?? ''} — {Math.round(ing.grams)} g
                {ing.optional ? ` (${t('item.optional')})` : ''}
              </Text>
            ))}
          </Card>
          {item.recipe.steps.length ? (
            <Card>
              <Text variant="heading">{t('item.method')}</Text>
              {item.recipe.steps.map((s, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                  <Text variant="label">{i + 1}.</Text>
                  <Text style={{ flex: 1 }}>{s}</Text>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      <Button
        title={t('item.log')}
        onPress={() => router.push({ pathname: '/diet/log', params: { itemId: item.id } })}
      />
      <Text variant="caption" color="textMuted" align="center">
        {t('item.estimateNote')}
      </Text>
    </Screen>
  );
}
