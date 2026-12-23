import { badgeIcon, dayLabel, formatKg, rangeLabel, routeForLink, signedKg, weekdayInitials } from '../format';
import { comparePair, sortPhotos, type ProgressPhoto } from '../photos';

jest.mock('expo-file-system', () => ({ Directory: jest.fn(), File: jest.fn(), Paths: {} }));
jest.mock('expo-image-picker', () => ({}));

describe('progress format', () => {
  it('formats weights with one decimal and a real minus sign', () => {
    expect(formatKg(72.35)).toBe('72.4');
    expect(formatKg(70)).toBe('70.0');
    expect(signedKg(-0.42)).toBe('−0.4');
    expect(signedKg(0.25)).toBe('+0.3');
    expect(signedKg(0.01)).toBe('0.0');
  });

  it('labels dates and ranges', () => {
    expect(dayLabel('2026-12-07')).toBe('7 Dec');
    expect(rangeLabel('2026-12-07', '2026-12-13')).toBe('7–13 Dec');
    expect(rangeLabel('2026-11-30', '2026-12-06')).toBe('30 Nov – 6 Dec');
    expect(weekdayInitials()).toHaveLength(7);
    expect(weekdayInitials()[0]).toBe('M');
  });

  it('maps badge icons, with a fallback', () => {
    expect(badgeIcon('dumbbell')).toBe('barbell');
    expect(badgeIcon('unknown')).toBe('ribbon');
  });

  it('maps notification links to app routes and ignores anything else', () => {
    expect(routeForLink('nutrix://progress/weekly/2026-12-14')).toBe('/progress/report/2026-12-14');
    expect(routeForLink('nutrix://workouts/today')).toBe('/workouts');
    expect(routeForLink('nutrix://diet/today')).toBe('/diet');
    expect(routeForLink('https://evil.example/x')).toBeNull();
    expect(routeForLink('nutrix://progress/weekly/../../x')).toBeNull();
    expect(routeForLink(null)).toBeNull();
  });
});

describe('progress photos', () => {
  const p = (id: string, localDate: string, takenAt = `${localDate}T10:00:00Z`): ProgressPhoto => ({
    id,
    uri: `file:///${id}.jpg`,
    localDate,
    takenAt,
  });

  it('sorts newest first and pairs the first and latest', () => {
    const list = [p('b', '2026-12-10'), p('a', '2026-11-01'), p('c', '2026-12-20')];
    expect(sortPhotos(list).map((x) => x.id)).toEqual(['c', 'b', 'a']);
    expect(comparePair(list)!.map((x) => x.id)).toEqual(['a', 'c']);
    expect(comparePair([p('a', '2026-11-01')])).toBeNull();
  });
});
