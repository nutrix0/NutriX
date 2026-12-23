import { proposalLines } from '../components/ProposalCard';
import type { CoachProposal } from '../types';

// babel-jest hoists this above the imports.
jest.mock('../queries', () => ({ useDecideProposal: jest.fn() }));

const t = (k: string, o?: Record<string, unknown>) => (o ? `${k} ${JSON.stringify(o)}` : k);

describe('proposalLines', () => {
  it('describes a meal swap with its deltas', () => {
    const lines = proposalLines(
      {
        kind: 'meal_swap',
        preview: {
          date: '2026-12-24',
          slotName: 'Dinner',
          from: { name: 'Aloo gobi' },
          to: { name: 'Palak paneer', kcalDeltaPct: 4.5, proteinDeltaG: 8.2 },
        },
      } as unknown as CoachProposal,
      t,
    );
    expect(lines[0]).toContain('"from":"Aloo gobi"');
    expect(lines[0]).toContain('"to":"Palak paneer"');
    expect(lines[1]).toContain('"value":"+5"');
    expect(lines[1]).toContain('"value":"+8.2"');
  });

  it('omits calories for targets when the server hid them', () => {
    const lines = proposalLines(
      {
        kind: 'targets',
        preview: {
          goal: 'fat_loss',
          targetWeightKg: 68,
          next: { calories: null, proteinG: 120, weeklyWeightChangeKg: -0.35 },
        },
      } as unknown as CoachProposal,
      t,
    );
    expect(lines.some((l) => l.startsWith('proposals.calories'))).toBe(false);
    expect(lines.some((l) => l.startsWith('proposals.protein'))).toBe(true);
    expect(lines.some((l) => l.includes('onboarding:goal.options.fat_loss.label'))).toBe(true);
  });
});
