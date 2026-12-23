import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityHeatmap, DailyBarChart, WeightTrendChart } from '@/components/charts';
import { Card, Pill, ProgressBar, SectionHeader, StatTile, Text } from '@/components/ui';
import { useEffectiveTextScale } from '@/theme/fontScale';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';
import { badgeIcon, dayLabel, formatHours, formatKg, formatNum, signedKg, weekdayInitials } from '../format';
import type { Badges, HeatmapDay, ProgressSummary } from '../types';
import { InsightList } from './InsightList';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Quick links to the log screens. */
export function LogShortcuts() {
  const { t } = useTranslation('progress');
  const { colors, radius, fontScale } = useTheme();
  // With large text the five shortcuts wrap onto more rows instead of truncating their labels.
  const minWidth = 64 * useEffectiveTextScale(fontScale);
  const items: { key: string; icon: IconName; href: Href }[] = [
    { key: 'weight', icon: 'speedometer-outline', href: '/progress/body' },
    { key: 'sleep', icon: 'moon-outline', href: '/progress/sleep' },
    { key: 'steps', icon: 'walk-outline', href: '/progress/steps' },
    { key: 'photos', icon: 'images-outline', href: '/progress/photos' },
    { key: 'reports', icon: 'document-text-outline', href: '/progress/reports' },
  ];
  return (
    <View style={styles.shortcuts}>
      {items.map((i) => (
        <Pressable
          key={i.key}
          accessibilityRole="button"
          accessibilityLabel={t(`log.${i.key}`)}
          onPress={() => router.push(i.href)}
          style={({ pressed }) => [
            styles.shortcut,
            {
              minWidth,
              borderRadius: radius.md,
              borderColor: colors.border,
              backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
            },
          ]}
        >
          <Ionicons name={i.icon} size={22} color={colors.primary} />
          <Text variant="caption" numberOfLines={2} align="center">
            {t(`log.${i.key}`)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function InsightsCard({ summary }: { summary: ProgressSummary }) {
  const { t } = useTranslation('progress');
  return (
    <Card>
      <SectionHeader title={t('insights.title')} />
      {summary.insights.length ? (
        <InsightList insights={summary.insights} />
      ) : (
        <Text color="textMuted">{t('insights.none')}</Text>
      )}
    </Card>
  );
}

export function WeightCard({ summary, readOnly }: { summary: ProgressSummary; readOnly?: boolean }) {
  const { t, i18n } = useTranslation('progress');
  const lang = i18n.language;
  const w = summary.weight;
  const paceTone = w.pace === 'on_track' ? 'primary' : w.pace === 'unknown' ? 'neutral' : 'accent';
  return (
    <Card>
      <SectionHeader
        title={t('weight.title')}
        {...(readOnly ? {} : { action: t('weight.log'), onAction: () => router.push('/progress/body') })}
      />
      {w.n >= 1 ? (
        <View style={styles.tiles}>
          <StatTile
            label={t('weight.latest')}
            value={w.latestKg !== null ? formatKg(w.latestKg, lang) : '—'}
            unit={t('weight.kg')}
          />
          <StatTile
            label={t('weight.trend')}
            value={w.emaKg !== null ? formatKg(w.emaKg, lang) : '—'}
            unit={t('weight.kg')}
          />
          <StatTile
            label={t('weight.perWeek')}
            value={w.rateKgPerWeek !== null ? signedKg(w.rateKgPerWeek, lang) : '—'}
            unit={t('weight.kg')}
          />
        </View>
      ) : null}
      {w.goal && w.pace !== 'unknown' ? (
        <View style={styles.row}>
          <Pill label={t(`weight.pace.${w.pace}`)} tone={paceTone} />
          {w.plannedKgPerWeek !== null ? (
            <Text variant="caption" color="textMuted">
              {t('weight.planned', { rate: signedKg(w.plannedKgPerWeek, lang) })}
            </Text>
          ) : null}
        </View>
      ) : null}
      <Text color="textMuted">{w.message}</Text>
      {w.confidence === 'low' ? (
        <Text variant="caption" color="textMuted">
          {t('weight.lowConfidence')}
        </Text>
      ) : null}
      {w.points.length >= 2 ? (
        <WeightTrendChart
          points={w.points}
          from={w.windowFrom}
          to={summary.elapsedTo}
          formatKg={(kg) => formatKg(kg, lang)}
          formatDate={(d) => dayLabel(d, lang)}
          labels={{
            weighIn: t('weight.weighIn'),
            trend: t('weight.trendLine'),
            band: t('weight.band'),
            date: t('weight.date'),
            summary: t('weight.summary', {
              n: w.n,
              latest: w.latestKg !== null ? formatKg(w.latestKg, lang) : '—',
              trend: w.emaKg !== null ? formatKg(w.emaKg, lang) : '—',
            }),
            readout: (p) =>
              t('weight.readout', {
                date: dayLabel(p.localDate, lang, true),
                kg: formatKg(p.weightKg, lang),
                ema: formatKg(p.emaKg, lang),
              }),
          }}
        />
      ) : (
        <Text variant="caption" color="textMuted">
          {t('weight.empty')}
        </Text>
      )}
    </Card>
  );
}

export function FoodCard({ summary }: { summary: ProgressSummary }) {
  const { t, i18n } = useTranslation('progress');
  const lang = i18n.language;
  const intake = summary.intake;
  if (!intake) {
    return (
      <Card>
        <SectionHeader title={t('food.title')} />
        <Text color="textMuted">{t('food.beforeOnboarding')}</Text>
      </Card>
    );
  }
  const showKcal = summary.display.showCalorieNumbers && intake.targets.kcalRange !== null;
  const range = intake.targets.kcalRange;
  const fmtDate = (d: string, short?: boolean) => (short ? String(Number(d.slice(8))) : dayLabel(d, lang, true));
  return (
    <Card>
      <SectionHeader title={t('food.title')} />
      <Text variant="caption" color="textMuted">
        {t('food.loggedDays', { count: intake.loggedDays })}
      </Text>
      <View style={styles.tiles}>
        <StatTile
          label={t('food.avgProtein')}
          value={intake.avgProteinG !== null ? formatNum(intake.avgProteinG, lang) : '—'}
          unit={t('food.proteinUnit')}
        />
        <StatTile label={t('food.proteinMet')} value={t('food.daysValue', { count: intake.daysProteinMet })} />
        {showKcal ? (
          <StatTile label={t('food.inRange')} value={t('food.daysValue', { count: intake.daysInRange ?? 0 })} />
        ) : null}
      </View>
      {intake.loggedDays === 0 ? <Text color="textMuted">{t('food.none')}</Text> : null}
      {intake.loggedDays > 0 ? (
        <>
          <Text variant="label">{`${t('food.protein')} (${t('food.proteinUnit')})`}</Text>
          <DailyBarChart
            days={intake.days.map((d) => ({ localDate: d.localDate, value: d.logged ? d.proteinG : null }))}
            target={intake.targets.proteinG}
            format={(v) => `${formatNum(v, lang)} ${t('food.proteinUnit')}`}
            formatTick={(v) => formatNum(v, lang)}
            formatDate={fmtDate}
            labels={{
              value: t('food.protein'),
              date: t('food.date'),
              target: t('food.target'),
              none: t('food.notLogged'),
              summary: t('food.proteinSummary', {
                target: formatNum(intake.targets.proteinG, lang),
                avg: intake.avgProteinG !== null ? formatNum(intake.avgProteinG, lang) : '—',
              }),
            }}
          />
        </>
      ) : null}
      {intake.loggedDays > 0 && showKcal && range ? (
        <>
          <Text variant="label">{`${t('food.calories')} (${t('food.kcalUnit')})`}</Text>
          <DailyBarChart
            days={intake.days.map((d) => ({ localDate: d.localDate, value: d.logged ? d.kcal : null }))}
            range={range}
            format={(v) => formatNum(v, lang)}
            formatDate={fmtDate}
            labels={{
              value: `${t('food.calories')} (${t('food.kcalUnit')})`,
              date: t('food.date'),
              target: t('food.targetRange'),
              none: t('food.notLogged'),
              summary: t('food.kcalSummary', {
                min: formatNum(range.min, lang),
                max: formatNum(range.max, lang),
                avg: intake.avgKcal !== null ? formatNum(intake.avgKcal, lang) : '—',
              }),
            }}
          />
        </>
      ) : null}
      {!summary.display.showCalorieNumbers ? (
        <Text variant="caption" color="textMuted">
          {t('food.hidden')}
        </Text>
      ) : null}
    </Card>
  );
}

export function WaterCard({ summary }: { summary: ProgressSummary }) {
  const { t, i18n } = useTranslation('progress');
  const lang = i18n.language;
  const water = summary.water;
  const target = summary.display.showWaterTarget ? water.targetMl : null;
  return (
    <Card>
      <SectionHeader title={t('water.title')} />
      <View style={styles.tiles}>
        <StatTile
          label={t('water.avg')}
          value={water.avgMl !== null ? formatNum(water.avgMl, lang) : '—'}
          unit={t('water.unit')}
        />
        {target !== null && water.daysMet !== null ? (
          <StatTile label={t('water.daysMet')} value={t('food.daysValue', { count: water.daysMet })} />
        ) : null}
      </View>
      {water.daysLogged ? <Text variant="label">{`${t('water.title')} (${t('water.unit')})`}</Text> : null}
      {water.daysLogged ? (
        <DailyBarChart
          days={water.days.map((d) => ({ localDate: d.localDate, value: d.ml || null }))}
          target={target}
          format={(v) => `${formatNum(v, lang)} ${t('water.unit')}`}
          formatTick={(v) => formatNum(v, lang)}
          formatDate={(d, short) => (short ? String(Number(d.slice(8))) : dayLabel(d, lang, true))}
          labels={{
            value: `${t('water.title')} (${t('water.unit')})`,
            date: t('food.date'),
            target: t('food.target'),
            none: t('food.notLogged'),
            summary: t('water.summary', { avg: water.avgMl !== null ? formatNum(water.avgMl, lang) : '—' }),
          }}
        />
      ) : (
        <Text color="textMuted">{t('water.none')}</Text>
      )}
    </Card>
  );
}

export function WorkoutsCard({ summary, readOnly }: { summary: ProgressSummary; readOnly?: boolean }) {
  const { t, i18n } = useTranslation(['progress', 'workouts']);
  const { colors } = useTheme();
  const lang = i18n.language;
  const w = summary.workouts;
  const target = w.hardSetsPerMuscleTarget;
  const muscles = Object.entries(w.setsPerMuscle)
    .filter(([m, v]) => v > 0 && m !== 'cardio')
    .sort((a, b) => b[1] - a[1]);
  // Weekly aim only makes sense against a week of sets.
  const weekly = summary.range === 'week';
  return (
    <Card>
      <SectionHeader
        title={t('workouts.title')}
        {...(readOnly ? {} : { action: t('workouts.history'), onAction: () => router.push('/progress/workouts') })}
      />
      <Text>
        {w.adherence.scheduled
          ? t('workouts.adherence', { done: w.adherence.done, scheduled: w.adherence.scheduled })
          : t('workouts.adherenceNone')}
        {w.adherence.extra ? ` ${t('workouts.extra', { count: w.adherence.extra })}` : ''}
      </Text>
      {w.adherence.scheduled ? (
        <ProgressBar
          value={Math.min(1, w.adherence.done / w.adherence.scheduled)}
          label={t('workouts.adherence', { done: w.adherence.done, scheduled: w.adherence.scheduled })}
        />
      ) : null}
      <View style={styles.tiles}>
        <StatTile label={t('workouts.sessions')} value={formatNum(w.sessions, lang)} />
        <StatTile label={t('workouts.sets')} value={formatNum(w.setCount, lang)} />
        <StatTile label={t('workouts.minutes')} value={formatNum(w.durationMin, lang)} />
      </View>
      <Text variant="label">{t('workouts.setsPerMuscle')}</Text>
      {weekly && target ? (
        <Text variant="caption" color="textMuted">
          {t('workouts.setsTarget', { min: target.min, max: target.max })}
        </Text>
      ) : null}
      {muscles.length === 0 ? <Text color="textMuted">{t('workouts.noSets')}</Text> : null}
      {muscles.map(([m, sets]) => {
        const within = !weekly || !target || (sets >= target.min && sets <= target.max);
        const name = t(`workouts:muscles.${m}`, { defaultValue: m });
        return (
          <View key={m} style={styles.muscle}>
            <View style={styles.between}>
              <Text variant="caption">{name}</Text>
              <Text variant="caption" style={{ color: within ? colors.text : colors.warning }}>
                {sets}
                {weekly && target ? ` / ${target.min}–${target.max}` : ''}
              </Text>
            </View>
            <ProgressBar
              value={weekly && target ? sets / target.max : sets / Math.max(...muscles.map((x) => x[1]))}
              label={`${name}: ${sets}`}
              tone={within ? 'primary' : 'accent'}
            />
          </View>
        );
      })}
      {w.e1rm.length ? (
        <>
          <Text variant="label">{t('workouts.strength')}</Text>
          {w.e1rm.slice(0, 5).map((e) => (
            <View key={e.exerciseId} style={styles.between}>
              <Text variant="caption" style={styles.flex} numberOfLines={1}>
                {e.name ?? '—'}
              </Text>
              <Text variant="caption" color="textMuted">
                {t('workouts.strengthRow', { last: formatKg(e.lastKg, lang), best: formatKg(e.bestKg, lang) })}
                {e.changeKg !== null && Math.abs(e.changeKg) >= 0.05
                  ? ` · ${t('workouts.change', { change: signedKg(e.changeKg, lang) })}`
                  : ''}
              </Text>
            </View>
          ))}
        </>
      ) : null}
      {summary.personalRecords.length ? (
        <>
          <Text variant="label">{t('workouts.records')}</Text>
          {summary.personalRecords.slice(0, 5).map((r) => (
            <View key={`${r.exerciseId}-${r.type}`} style={styles.row}>
              <Ionicons name="trophy" size={14} color={colors.accent} />
              <Text variant="caption" style={styles.flex}>
                {r.name ?? '—'} · {t(`workouts:records.${r.type}`, { defaultValue: r.type })}:{' '}
                {formatNum(r.value, lang, 1)} {r.unit} · {dayLabel(r.localDate, lang)}
              </Text>
            </View>
          ))}
        </>
      ) : null}
    </Card>
  );
}

export function RecoveryCard({ summary }: { summary: ProgressSummary }) {
  const { t, i18n } = useTranslation('progress');
  const lang = i18n.language;
  const { sleep, steps } = summary;
  return (
    <Card>
      <SectionHeader title={t('recovery.title')} />
      <View style={styles.tiles}>
        <StatTile
          label={t('recovery.avgSleep')}
          value={sleep.avgHours !== null ? formatHours(sleep.avgHours, lang) : '—'}
          unit={t('recovery.hours')}
        />
        <StatTile
          label={t('recovery.avgSteps')}
          value={steps.avgSteps !== null ? formatNum(steps.avgSteps, lang) : '—'}
        />
      </View>
      <View style={styles.between}>
        <Text variant="caption" color="textMuted">
          {t('recovery.nights', { count: sleep.nights })}
          {sleep.avgQuality !== null ? ` · ${t('recovery.quality')} ${formatNum(sleep.avgQuality, lang, 1)}/5` : ''}
        </Text>
        <Text variant="caption" color="textMuted">
          {t('recovery.stepDays', { count: steps.daysLogged })}
        </Text>
      </View>
      {steps.daysLogged ? <Text variant="label">{t('recovery.steps')}</Text> : null}
      {steps.daysLogged ? (
        <DailyBarChart
          days={fillDays(
            summary,
            steps.days.map((d) => ({ localDate: d.localDate, value: d.count })),
          )}
          format={(v) => formatNum(v, lang)}
          formatTick={(v) => (v >= 1000 ? `${formatNum(v / 1000, lang, 1)}k` : formatNum(v, lang))}
          formatDate={(d, short) => (short ? String(Number(d.slice(8))) : dayLabel(d, lang, true))}
          labels={{
            value: t('recovery.steps'),
            date: t('recovery.date'),
            none: '—',
            summary: t('recovery.stepsSummary', {
              avg: steps.avgSteps !== null ? formatNum(steps.avgSteps, lang) : '—',
            }),
          }}
        />
      ) : null}
    </Card>
  );
}

/** Every day of the range (heatmap days give the full list), with values where there are some. */
function fillDays(summary: ProgressSummary, values: { localDate: string; value: number }[]) {
  const byDate = new Map(values.map((v) => [v.localDate, v.value]));
  return summary.heatmap.map((h) => ({ localDate: h.localDate, value: byDate.get(h.localDate) ?? null }));
}

export function ActivityCard({ summary }: { summary: ProgressSummary }) {
  const { t, i18n } = useTranslation('progress');
  const lang = i18n.language;
  const describe = (d: HeatmapDay) => {
    const parts = [
      d.workout ? t('activity.workout') : null,
      d.logged ? t('activity.food') : null,
      d.water ? t('activity.water') : null,
    ].filter(Boolean);
    return t('activity.describe', {
      date: dayLabel(d.localDate, lang, true),
      parts: parts.length ? parts.join(', ') : t('activity.nothing'),
    });
  };
  return (
    <Card>
      <SectionHeader title={t('activity.title')} />
      <ActivityHeatmap
        days={summary.heatmap}
        weekdays={weekdayInitials(lang)}
        describe={describe}
        labels={{ less: t('activity.less'), more: t('activity.more'), hint: t('activity.hint') }}
      />
    </Card>
  );
}

export function BadgesCard({ badges, summary }: { badges: Badges | undefined; summary: ProgressSummary }) {
  const { t, i18n } = useTranslation('progress');
  const { colors, radius } = useTheme();
  const earned = badges?.items.filter((b) => b.earned) ?? [];
  const next = badges?.items
    .filter((b) => !b.earned)
    .sort((a, b) => b.progress - a.progress)
    .slice(0, 2);
  const show = summary.badges.length
    ? summary.badges.map((b) => ({ code: b.code, title: b.title, icon: b.icon }))
    : earned.slice(-4).reverse();
  return (
    <Card>
      <SectionHeader
        title={t('badges.title')}
        action={t('badges.seeAll')}
        onAction={() => router.push('/progress/badges')}
      />
      {badges ? (
        <Text variant="caption" color="textMuted">
          {t('badges.count', { earned: badges.earnedCount, total: badges.total })}
        </Text>
      ) : null}
      {show.length ? (
        <View style={styles.badgeRow}>
          {show.map((b) => (
            <View key={b.code} style={styles.badge} accessible accessibilityLabel={b.title}>
              <View style={[styles.badgeIcon, { backgroundColor: colors.accentSoft, borderRadius: radius.pill }]}>
                <Ionicons name={badgeIcon(b.icon)} size={22} color={colors.accent} />
              </View>
              <Text variant="caption" align="center" numberOfLines={2}>
                {b.title}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text color="textMuted">{t('badges.none')}</Text>
      )}
      {next?.map((b) => (
        <View key={b.code} style={styles.muscle}>
          <View style={styles.between}>
            <Text variant="caption">{b.title}</Text>
            <Text variant="caption" color="textMuted">
              {t('badges.progress', {
                current: formatNum(Math.min(b.current, b.threshold), i18n.language),
                threshold: formatNum(b.threshold, i18n.language),
              })}
            </Text>
          </View>
          <ProgressBar value={b.progress} label={`${b.title}: ${Math.round(b.progress * 100)}%`} tone="accent" />
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shortcut: {
    flex: 1,
    minHeight: TOUCH_TARGET + 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center' },
  flex: { flex: 1 },
  muscle: { gap: 4 },
  badgeRow: { flexDirection: 'row', gap: 10 },
  badge: { width: 72, alignItems: 'center', gap: 6 },
  badgeIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
