import { useTranslation } from 'react-i18next';
import { Chips } from '@/components/ui';
import { addDays } from '@/lib/dates';

/** Today, yesterday … up to `days` back. */
export function DayChips({
  today,
  value,
  onChange,
  days = 7,
  label,
}: {
  today: string;
  value: string;
  onChange: (date: string) => void;
  days?: number;
  label?: string;
}) {
  const { t } = useTranslation('progress');
  const options = Array.from({ length: days }, (_, i) => ({
    value: addDays(today, -i),
    label: i === 0 ? t('dates.today') : i === 1 ? t('dates.yesterday') : t('dates.daysAgo', { count: i }),
  }));
  return <Chips label={label ?? t('dates.label')} options={options} value={value} onChange={onChange} />;
}
