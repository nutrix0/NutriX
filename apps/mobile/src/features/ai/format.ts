/** "today 5:30 am" / "Fri 5:30 am" style time for when an allowance resets. */
export function formatReset(iso: string, locale: string, now: Date = new Date()): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return iso;
  const tag = locale === 'hi' ? 'hi-IN' : 'en-IN';
  const time = at.toLocaleTimeString(tag, { hour: 'numeric', minute: '2-digit' });
  const sameDay = at.toDateString() === now.toDateString();
  if (sameDay) return time;
  const day = at.toLocaleDateString(tag, { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day}, ${time}`;
}

/** Seconds → "2 h 5 min" / "45 min" / "30 s" (unit words come from the caller's translations). */
export function splitDuration(totalSec: number): { h: number; m: number; s: number } {
  const sec = Math.max(0, Math.round(totalSec));
  return { h: Math.floor(sec / 3600), m: Math.floor((sec % 3600) / 60), s: sec % 60 };
}
