import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { TFunction } from 'i18next';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, Chips, Loading, Notice, Screen, Stepper, Text, TextField } from '@/components/ui';
import { logLibraryItem, logQuickAdd } from '@/features/nutrition/actions';
import { ItemResultRow } from '@/features/nutrition/components/ItemResultRow';
import { NutritionFacts } from '@/features/nutrition/components/NutritionFacts';
import { slotForHour, slotName } from '@/features/nutrition/labels';
import {
  clampQuantity,
  defaultServing,
  gramsFor,
  previewNutrients,
  QUANTITY_STEP,
  servingOptions,
  MAX_QUANTITY,
  MIN_QUANTITY,
} from '@/features/nutrition/portions';
import { useFoodDetail, useFoodSearch, useNutritionDay, useRecentFoods } from '@/features/nutrition/queries';
import {
  EMPTY_QUICK_ADD,
  validateQuickAdd,
  type QuickAddDraft,
  type QuickAddError,
} from '@/features/nutrition/quickAdd';
import { useUserId } from '@/features/nutrition/sync';
import { MEAL_SLOTS, type FoodSearchItem, type MealSlot } from '@/features/nutrition/types';
import { tap } from '@/features/workouts/haptics';
import { localDate } from '@/lib/dates';

type Tab = 'search' | 'recent' | 'quick';
type Picked = Pick<
  FoodSearchItem,
  'id' | 'slug' | 'name' | 'kind' | 'serving' | 'perServing' | 'uncertaintyPct' | 'safeForUser' | 'reasons'
> & { lastServingKey?: string | null; lastQuantity?: number; source: 'search' | 'recent' };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isSlot = (s: string | undefined): s is MealSlot => !!s && (MEAL_SLOTS as readonly string[]).includes(s);

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** Serving picker + quantity stepper with live nutrition, then "Add". */
function AddPanel({
  picked,
  slot,
  date,
  showCalories,
  onDone,
  onCancel,
}: {
  picked: Picked;
  slot: MealSlot;
  date: string;
  showCalories: boolean;
  onDone: (name: string) => void;
  onCancel: () => void;
}) {
  const { t, i18n } = useTranslation(['nutrition', 'common']);
  const userId = useUserId();
  const detail = useFoodDetail(picked.id);
  const options = useMemo(() => servingOptions(picked, detail.data), [picked, detail.data]);
  const [servingKey, setServingKey] = useState<string | null>(picked.lastServingKey ?? null);
  const [quantity, setQuantity] = useState(clampQuantity(picked.lastQuantity ?? 1));
  const serving = options.find((o) => o.key === servingKey) ?? defaultServing(options);
  if (!serving) return null;
  const nutrients = previewNutrients(serving, quantity);
  const shown = showCalories ? nutrients : { ...nutrients, kcal: null };

  return (
    <Card tone="primary">
      <Text variant="heading">{picked.name}</Text>
      {picked.safeForUser === false ? (
        <Notice tone="warning" title={t('item.notSuitable')}>
          {picked.reasons?.map((r) => r.message).join('; ') || t('item.notSuitableBody')}
        </Notice>
      ) : null}
      {options.length > 1 ? (
        <Chips
          label={t('log.serving')}
          options={options.map((o) => ({ value: o.key, label: o.label }))}
          value={serving.key}
          onChange={setServingKey}
        />
      ) : (
        <Text color="textMuted">{serving.label}</Text>
      )}
      <Stepper
        label={t('log.quantity')}
        value={quantity}
        onChange={(v) => setQuantity(clampQuantity(v))}
        step={QUANTITY_STEP}
        min={MIN_QUANTITY}
        max={MAX_QUANTITY}
        format={(v) =>
          new Intl.NumberFormat(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { maximumFractionDigits: 2 }).format(v)
        }
        decreaseLabel={t('log.less')}
        increaseLabel={t('log.more')}
      />
      <Text variant="caption" color="textMuted">
        {t('log.grams', { g: Math.round(gramsFor(serving, quantity)) })}
      </Text>
      <NutritionFacts nutrients={shown} uncertaintyPct={picked.uncertaintyPct} />
      <Button
        title={t('log.addTo', { slot: slotName(t, slot) })}
        onPress={() => {
          if (!userId) return;
          tap('success');
          void logLibraryItem(userId, {
            date,
            slot,
            item: { id: picked.id, kind: picked.kind, name: picked.name, uncertaintyPct: picked.uncertaintyPct },
            serving,
            quantity,
            source: picked.source,
            showCalories,
          });
          onDone(picked.name);
        }}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          title={t('log.details')}
          variant="ghost"
          style={{ flex: 1 }}
          onPress={() => router.push({ pathname: '/diet/item/[idOrSlug]', params: { idOrSlug: picked.slug } })}
        />
        <Button title={t('common:actions.cancel')} variant="ghost" style={{ flex: 1 }} onPress={onCancel} />
      </View>
    </Card>
  );
}

function quickErrorText(t: TFunction, e: QuickAddError | undefined): string | undefined {
  if (!e) return undefined;
  return t(`quick.errors.${e.code}`, { expected: e.expected, max: e.max });
}

function QuickAdd({ slot, date, onDone }: { slot: MealSlot; date: string; onDone: (name: string) => void }) {
  const { t } = useTranslation(['nutrition', 'common']);
  const userId = useUserId();
  const [draft, setDraft] = useState<QuickAddDraft>(EMPTY_QUICK_ADD);
  const [errors, setErrors] = useState<Partial<Record<keyof QuickAddDraft, QuickAddError>>>({});
  const set = (k: keyof QuickAddDraft) => (v: string) => {
    setDraft((d) => ({ ...d, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const submit = () => {
    const r = validateQuickAdd(draft);
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    if (!userId) return;
    tap('success');
    void logQuickAdd(userId, { date, slot, values: r.values, showCalories: true });
    setDraft(EMPTY_QUICK_ADD);
    onDone(r.values.name);
  };
  const num = { keyboardType: 'decimal-pad' as const, inputMode: 'decimal' as const };
  return (
    <Card>
      <Text color="textMuted">{t('quick.body')}</Text>
      <TextField
        label={t('quick.name')}
        value={draft.name}
        onChangeText={set('name')}
        error={quickErrorText(t, errors.name)}
        maxLength={80}
      />
      <TextField
        label={t('quick.kcal')}
        value={draft.kcal}
        onChangeText={set('kcal')}
        error={quickErrorText(t, errors.kcal)}
        suffix="kcal"
        {...num}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('macros.protein')}
            value={draft.proteinG}
            onChangeText={set('proteinG')}
            error={quickErrorText(t, errors.proteinG)}
            suffix={t('common:units.g')}
            {...num}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('macros.carbs')}
            value={draft.carbsG}
            onChangeText={set('carbsG')}
            error={quickErrorText(t, errors.carbsG)}
            suffix={t('common:units.g')}
            {...num}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label={t('macros.fat')}
            value={draft.fatG}
            onChangeText={set('fatG')}
            error={quickErrorText(t, errors.fatG)}
            suffix={t('common:units.g')}
            {...num}
          />
        </View>
      </View>
      <Text variant="caption" color="textMuted">
        {t('quick.hint')}
      </Text>
      <Button title={t('log.addTo', { slot: slotName(t, slot) })} onPress={submit} />
    </Card>
  );
}

export default function LogFoodScreen() {
  const { t } = useTranslation(['nutrition', 'common']);
  const params = useLocalSearchParams<{ date?: string; slot?: string; itemId?: string }>();
  const date = params.date && DATE_RE.test(params.date) ? params.date : localDate();
  const dayQ = useNutritionDay(date);
  const display = dayQ.data?.day.display ?? { showCalorieNumbers: true, showWaterTarget: true };
  const daySlots = dayQ.data?.day.planned?.meals.map((m) => m.slot) ?? [];
  const [slot, setSlot] = useState<MealSlot>(
    isSlot(params.slot) ? params.slot : slotForHour(new Date().getHours(), daySlots),
  );
  const [tab, setTab] = useState<Tab>('search');
  const [q, setQ] = useState('');
  const debounced = useDebounced(q, 300);
  const search = useFoodSearch(debounced, null);
  const recent = useRecentFoods();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [added, setAdded] = useState<string[]>([]);

  // Opened from an item's detail page with ?itemId=: preselect it once its summary is known.
  const fromParam = useFoodDetail(params.itemId ?? null);
  const [paramPicked, setParamPicked] = useState(false);
  if (!paramPicked && fromParam.data) {
    setParamPicked(true);
    setPicked({ ...fromParam.data, safeForUser: fromParam.data.safeForUser ?? undefined, source: 'search' });
  }

  const onAdded = (name: string) => {
    setAdded((a) => [...a, name]);
    setPicked(null);
  };

  const tabs: { value: Tab; label: string }[] = [
    { value: 'search', label: t('log.tabs.search') },
    { value: 'recent', label: t('log.tabs.recent') },
    { value: 'quick', label: t('log.tabs.quick') },
  ];

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: t('log.title'),
          headerRight: () => (
            <Button title={t('common:actions.done')} variant="ghost" size="sm" onPress={() => router.back()} />
          ),
        }}
      />
      <Chips
        label={t('log.slot')}
        options={MEAL_SLOTS.map((s) => ({ value: s, label: slotName(t, s) }))}
        value={slot}
        onChange={setSlot}
      />
      {added.length ? (
        <Notice tone="success" title={t('log.addedTitle', { count: added.length })}>
          {added.join(', ')}
        </Notice>
      ) : null}
      {picked ? (
        <AddPanel
          key={picked.id}
          picked={picked}
          slot={slot}
          date={date}
          showCalories={display.showCalorieNumbers}
          onDone={onAdded}
          onCancel={() => setPicked(null)}
        />
      ) : null}
      <Chips options={tabs} value={tab} onChange={setTab} />

      {tab === 'search' ? (
        <View style={{ gap: 8 }}>
          <TextField
            label={t('log.searchLabel')}
            placeholder={t('log.searchPlaceholder')}
            value={q}
            onChangeText={setQ}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            helper={t('log.searchHelp')}
          />
          {debounced.trim().length < 2 ? null : search.isPending ? (
            <Loading />
          ) : search.isError ? (
            <Notice tone="danger">{errorMessage(search.error, t)}</Notice>
          ) : search.data.items.length === 0 ? (
            <Text color="textMuted">{t('log.noResults', { q: debounced })}</Text>
          ) : (
            search.data.items.map((item) => (
              <ItemResultRow
                key={item.id}
                item={item}
                selected={picked?.id === item.id}
                onPress={() => setPicked({ ...item, source: 'search' })}
              />
            ))
          )}
        </View>
      ) : null}

      {tab === 'recent' ? (
        <View style={{ gap: 8 }}>
          {recent.isPending ? (
            <Loading />
          ) : recent.isError ? (
            <Notice tone="danger">{errorMessage(recent.error, t)}</Notice>
          ) : recent.data.items.length === 0 ? (
            <Text color="textMuted">{t('log.noRecent')}</Text>
          ) : (
            recent.data.items.map((item) => (
              <ItemResultRow
                key={item.id}
                item={item}
                selected={picked?.id === item.id}
                onPress={() =>
                  setPicked({
                    ...item,
                    source: 'recent',
                    lastServingKey: item.lastServingKey,
                    lastQuantity: item.lastQuantity,
                  })
                }
              />
            ))
          )}
        </View>
      ) : null}

      {tab === 'quick' ? (
        display.showCalorieNumbers ? (
          <QuickAdd slot={slot} date={date} onDone={onAdded} />
        ) : (
          <Notice tone="info">{t('quick.hidden')}</Notice>
        )
      ) : null}
    </Screen>
  );
}
