import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorState, Loading, Screen } from '@/components/ui';
import { ProposalCard } from '@/features/coach/components/ProposalCard';
import { useProposals } from '@/features/coach/queries';

/** Every coach suggestion, pending first. */
export default function ProposalsScreen() {
  const { t } = useTranslation('coach');
  const q = useProposals();
  const header = <Stack.Screen options={{ title: t('proposals.title') }} />;
  if (q.isPending)
    return (
      <Screen>
        {header}
        <Loading />
      </Screen>
    );
  if (q.isError)
    return (
      <Screen>
        {header}
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </Screen>
    );
  const items = [...q.data].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'));
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {header}
      {items.length === 0 ? <EmptyState title={t('proposals.title')} body={t('proposals.empty')} /> : null}
      {items.map((p) => (
        <ProposalCard key={p.id} proposal={p} />
      ))}
    </Screen>
  );
}
