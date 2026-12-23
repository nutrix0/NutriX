import {
  addDays,
  date,
  greetingKey,
  hourIn,
  isLocalDate,
  kcalText,
  num,
  readingMinutes,
  signed,
  time,
  todayIn,
} from '@/lib/format';

describe('formatters', () => {
  it('formats numbers the Indian way', () => {
    expect(num('en', 100000)).toBe('1,00,000');
    expect(num('en', 67.46, 1)).toBe('67.5');
    expect(num('en', null)).toBe('–');
  });

  it('signs changes', () => {
    expect(signed('en', -0.46, 2)).toMatch(/^[−-]0\.46$/);
    expect(signed('en', 0.5, 1)).toBe('+0.5');
  });

  it('hides calories when the person chose to', () => {
    expect(kcalText('en', 1510, { showCalorieNumbers: true })).toBe('1,510 kcal');
    expect(kcalText('en', 1510, { showCalorieNumbers: false })).toBeNull();
    expect(kcalText('en', null, null)).toBeNull();
  });

  it('formats calendar dates without shifting them across time zones', () => {
    expect(date('en', '2026-12-21')).toBe('21 Dec 2026');
    expect(date('hi', '2026-12-21')).toContain('2026');
  });

  it('works in the person’s time zone', () => {
    const at = new Date('2026-12-23T20:00:00.000Z');
    expect(todayIn('Asia/Kolkata', at)).toBe('2026-12-24');
    expect(todayIn('America/New_York', at)).toBe('2026-12-23');
    expect(hourIn('Asia/Kolkata', at)).toBe(1);
    expect(time('en', '2026-12-23T13:41:00.000Z', 'Asia/Kolkata')).toMatch(/7:11\s?pm/i);
  });

  it('does date arithmetic on YYYY-MM-DD', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(isLocalDate('2026-12-23')).toBe(true);
    expect(isLocalDate('23-12-2026')).toBe(false);
  });

  it('greets by the hour and estimates reading time', () => {
    expect(greetingKey(7)).toBe('morning');
    expect(greetingKey(14)).toBe('afternoon');
    expect(greetingKey(21)).toBe('evening');
    expect(readingMinutes('word '.repeat(600))).toBe(3);
    expect(readingMinutes('')).toBe(1);
  });
});
