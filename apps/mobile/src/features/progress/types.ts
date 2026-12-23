import type { components } from '@nutrix/api';

type S = components['schemas'];

export type ProgressSummary = S['ProgressSummary'];
export type WeightPoint = ProgressSummary['weight']['points'][number];
export type HeatmapDay = ProgressSummary['heatmap'][number];
export type Insight = ProgressSummary['insights'][number];
export type BodyMetric = S['BodyMetric'];
export type SleepLog = S['SleepLog'];
export type StepList = S['StepList'];
export type StepDay = StepList['days'][number];
export type Streaks = S['Streaks'];
export type Badges = S['Badges'];
export type Badge = Badges['items'][number];
export type WeeklyReportList = S['WeeklyReportList'];
export type WeeklyReport = S['WeeklyReport'];
export type DashboardToday = S['DashboardToday'];
export type Notification = S['Notification'];
export type NotificationInbox = S['NotificationInbox'];
export type NotificationPreferences = S['NotificationPreferences'];
export type NotificationPreferencesPatch = S['NotificationPreferencesPatch'];
export type NotificationCategory = keyof NotificationPreferences['categories'];

export type ProgressSyncRequest = S['ProgressSyncRequest'];
export type ProgressSyncResult = S['ProgressSyncResult'];
export type BodySyncEntry = NonNullable<ProgressSyncRequest['bodyMetrics']>[number];
export type SleepSyncEntry = NonNullable<ProgressSyncRequest['sleep']>[number];
export type StepSyncEntry = NonNullable<ProgressSyncRequest['steps']>[number];

export type SummaryRange = 'week' | 'month';
