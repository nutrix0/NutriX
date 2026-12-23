import {
  bandPath,
  columnPath,
  dayIndex,
  daysBetween,
  linePath,
  linear,
  nearestIndex,
  niceStep,
  niceTicks,
  weekColumns,
} from '@/lib/chart-scale';

describe('chart scales', () => {
  it('maps a domain onto a range (inverted y works)', () => {
    const y = linear([60, 80], [200, 0]);
    expect(y(60)).toBe(200);
    expect(y(80)).toBe(0);
    expect(y(70)).toBe(100);
  });

  it('picks nice steps', () => {
    expect(niceStep(10, 4)).toBe(2.5);
    expect(niceStep(3.2, 4)).toBe(1);
    expect(niceStep(2400, 4)).toBe(1000);
    expect(niceStep(0, 4)).toBe(1);
  });

  it('builds round ticks that cover the data', () => {
    const t = niceTicks(71.3, 74.8, 4);
    expect(t[0]).toBeLessThanOrEqual(71.3);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(74.8);
    expect(t).toEqual([71, 72, 73, 74, 75]);
  });

  it('pads a flat series so it is not drawn on an edge', () => {
    const t = niceTicks(70, 70, 4);
    expect(t[0]).toBeLessThan(70);
    expect(t[t.length - 1]).toBeGreaterThan(70);
  });

  it('counts days across month ends', () => {
    expect(dayIndex('2026-11-28', '2026-12-02')).toBe(4);
    expect(daysBetween('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('finds the nearest point', () => {
    expect(nearestIndex([0, 10, 20, 30], 14)).toBe(1);
    expect(nearestIndex([0, 10, 20, 30], 26)).toBe(3);
    expect(nearestIndex([], 3)).toBe(-1);
  });

  it('draws columns rounded at the data end only, and nothing for zero', () => {
    const d = columnPath(10, 20, 50, 100);
    expect(d.startsWith('M10,100 V54')).toBe(true);
    expect(d.endsWith('V100 Z')).toBe(true);
    expect(columnPath(10, 20, 100, 100)).toBe('');
  });

  it('breaks lines at gaps', () => {
    expect(
      linePath([
        { x: 0, y: 1 },
        { x: 1, y: 2 },
        { x: 2, y: null },
        { x: 3, y: 4 },
      ]),
    ).toBe('M0,1 L1,2 M3,4');
  });

  it('closes the band polygon', () => {
    const d = bandPath([
      { x: 0, low: 10, high: 5 },
      { x: 10, low: 12, high: 6 },
    ]);
    expect(d).toBe('M0,5 L10,6 L10,12 L0,10 Z');
    expect(bandPath([{ x: 0, low: 1, high: 0 }])).toBe('');
  });

  it('lays days into Monday-first week columns', () => {
    // 2026-12-02 is a Wednesday.
    const days = daysBetween('2026-12-02', '2026-12-08').map((localDate) => ({ localDate }));
    const cols = weekColumns(days);
    expect(cols).toHaveLength(2);
    expect(cols[0]!.slice(0, 2)).toEqual([null, null]);
    expect(cols[0]![2]).toEqual({ localDate: '2026-12-02' });
    expect(cols[1]![0]).toEqual({ localDate: '2026-12-07' });
    expect(cols[1]![2]).toBeNull();
  });
});
