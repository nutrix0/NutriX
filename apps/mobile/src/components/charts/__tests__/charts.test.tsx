import { fireEvent, render, screen } from '@testing-library/react-native';
import '@/i18n';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ActivityHeatmap } from '../ActivityHeatmap';
import { DailyBarChart } from '../DailyBarChart';

const layout = { nativeEvent: { layout: { width: 360, height: 150, x: 0, y: 0 } } };

describe('charts', () => {
  it('describes a bar chart for screen readers and shows a table on request', async () => {
    await render(
      <ThemeProvider>
        <DailyBarChart
          days={[
            { localDate: '2026-12-21', value: 2750 },
            { localDate: '2026-12-22', value: null },
          ]}
          target={2500}
          format={(v) => `${v} ml`}
          formatDate={(d) => d}
          labels={{ value: 'Water', date: 'Date', target: 'Target', none: 'Not logged', summary: 'Water per day' }}
        />
      </ThemeProvider>,
    );
    const plot = screen.getByRole('image', { name: 'Water per day' });
    await fireEvent(plot, 'layout', layout);
    // Pressing the first column reads it out.
    await fireEvent(plot, 'responderGrant', { nativeEvent: { locationX: 60 } });
    expect(screen.getByText('2026-12-21 · 2750 ml · Target 2500 ml')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Show as table' }));
    expect(screen.getByLabelText('Date: 2026-12-22, Water: —')).toBeTruthy();
  });

  it('makes each heatmap day a labelled button', async () => {
    await render(
      <ThemeProvider>
        <ActivityHeatmap
          days={[
            { localDate: '2026-12-21', level: 2 },
            { localDate: '2026-12-22', level: 0 },
          ]}
          weekdays={['M', 'T', 'W', 'T', 'F', 'S', 'S']}
          describe={(d) => `${d.localDate}: level ${d.level}`}
          labels={{ less: 'Less', more: 'More', hint: 'Tap a day' }}
        />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: '2026-12-21: level 2' }));
    expect(screen.getByText('2026-12-21: level 2', { exact: true })).toBeTruthy();
  });
});
