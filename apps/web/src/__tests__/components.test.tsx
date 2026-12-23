// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { Meter } from '@/components/app/Meter';
import { BarChart } from '@/components/charts/BarChart';
import { ChartTable } from '@/components/charts/ChartTable';
import { Field } from '@/components/forms/Field';

afterEach(cleanup);

describe('Field', () => {
  it('labels the input and links help and error text', () => {
    render(<Field id="email" label="Email" help="We never share it" error="Enter your email." />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveProperty('name', 'email');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('email-help email-error');
    expect(screen.getByText('Enter your email.').id).toBe('email-error');
  });

  it('is not marked invalid without an error', () => {
    render(<Field id="name" label="Name" />);
    expect(screen.getByLabelText('Name').hasAttribute('aria-invalid')).toBe(false);
  });
});

describe('charts', () => {
  it('draws an accessible bar chart with one column per logged day', () => {
    const { container } = render(
      <BarChart
        days={[
          { localDate: '2026-12-21', value: 6000 },
          { localDate: '2026-12-22', value: null },
          { localDate: '2026-12-23', value: 9000 },
        ]}
        target={8000}
        label="Steps each day."
        formatValue={String}
        formatDay={(d) => d.slice(8)}
        legend={{ value: 'Steps', target: 'Target' }}
      />,
    );
    expect(screen.getByRole('img', { name: 'Steps each day.' })).toBeTruthy();
    expect(container.querySelectorAll('path').length).toBe(2);
    expect(container.querySelectorAll('line[stroke-dasharray], line').length).toBeGreaterThan(0);
  });

  it('offers the same data as a table', () => {
    render(
      <ChartTable summary="Show as table" caption="Steps" headers={['Day', 'Steps']} rows={[['21 Dec', '6,000']]} />,
    );
    expect(screen.getByRole('table', { name: 'Steps' })).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: '21 Dec' })).toBeTruthy();
  });

  it('keeps meter fills within the bar', () => {
    const { container } = render(<Meter value={3000} max={2500} label="Water" detail="3,000 of 2,500 ml" />);
    const fill = container.querySelector('[style]') as HTMLElement;
    expect(fill.style.width).toBe('100%');
    expect(screen.getByText('3,000 of 2,500 ml')).toBeTruthy();
  });
});
