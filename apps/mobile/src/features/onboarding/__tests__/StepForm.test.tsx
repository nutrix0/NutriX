import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import '@/i18n';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { buildStep, draftFromAnswers, type Drafts } from '../forms';
import { STEP_IDS } from '../options';
import { StepForm } from '../StepForm';

function Harness({ onDraft }: { onDraft: (d: Drafts['workout']) => void }) {
  const [draft, setDraft] = useState(draftFromAnswers('workout', {}));
  return (
    <ThemeProvider>
      <StepForm
        step="workout"
        draft={draft}
        onChange={(d) => {
          setDraft(d);
          onDraft(d);
        }}
        errors={{}}
      />
    </ThemeProvider>
  );
}

describe('StepForm', () => {
  it.each(STEP_IDS)('renders the %s step with real labels', async (step) => {
    await render(
      <ThemeProvider>
        <StepForm step={step} draft={draftFromAnswers(step, {})} onChange={() => undefined} errors={{}} />
      </ThemeProvider>,
    );
    // No raw i18n keys leak into the UI.
    expect(screen.queryAllByText(/^(onboarding|common):/)).toHaveLength(0);
    expect(screen.queryAllByText(/\.(label|description)$/)).toHaveLength(0);
  });

  it('builds a valid workout step from taps', async () => {
    let latest = draftFromAnswers('workout', {});
    await render(<Harness onDraft={(d) => (latest = d)} />);
    await fireEvent.press(screen.getByLabelText('At home. Bodyweight and the equipment you have'));
    await fireEvent.press(screen.getByText('30 min'));
    await fireEvent.press(screen.getByText('Dumbbells'));
    await fireEvent.press(screen.getByText('Yoga mat'));
    await fireEvent.press(screen.getByText('No equipment')); // exclusive: clears the others
    await fireEvent.press(screen.getByLabelText('More days'));
    expect(buildStep('workout', latest)).toEqual({
      ok: true,
      body: { location: 'home', daysPerWeek: 4, sessionMinutes: 30, equipment: ['none'] },
    });
  });
});
