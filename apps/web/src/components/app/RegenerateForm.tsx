import { regenerateMealPlan } from '@/actions/app';
import { ActionForm } from '../forms/ActionForm';
import { ConfirmButton } from '../forms/ConfirmButton';

export function RegenerateForm({
  locale,
  labels,
}: {
  locale: string;
  labels: { button: string; confirm: string; pending: string };
}) {
  return (
    <ActionForm action={regenerateMealPlan.bind(null, locale)} messageFirst={false}>
      <ConfirmButton confirm={labels.confirm} pendingLabel={labels.pending} className="btn btn-primary btn-sm">
        {labels.button}
      </ConfirmButton>
    </ActionForm>
  );
}
