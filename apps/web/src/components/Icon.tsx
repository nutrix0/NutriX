/** Small line icons (24 px grid, currentColor). Decorative unless given a label. */
const PATHS = {
  dumbbell: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
  bowl: 'M3 11h18a9 9 0 0 1-18 0ZM8 7c0-1.5 1-2 1-3.5M12 7c0-1.5 1-2 1-3.5M16 7c0-1.5 1-2 1-3.5',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 12h.01',
  offline:
    'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4.2-2.6M19 13a10 10 0 0 0-2.3-1.6M2 9.5a15 15 0 0 1 4.6-2.9M22 9.5a15 15 0 0 0-9.6-3.4M12 20h.01',
  chart: 'M4 20V4M4 20h16M8 16l3-4 3 2 5-6',
  language: 'M4 5h9M8.5 3v2M6 5c.5 3 2.5 6 6 8M11 5c-.7 3.5-3 6.5-7 8.5M13 21l4-10 4 10M14.5 17.5h5',
  shield: 'M12 3 4.5 6v5.5c0 4.4 3.2 8.4 7.5 9.5 4.3-1.1 7.5-5.1 7.5-9.5V6L12 3ZM9 12l2 2 4-4',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7.2 4.5 4.5 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16ZM10 20.5a2 2 0 0 0 4 0',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  flame:
    'M12 21c-4 0-6.5-2.8-6.5-6.3 0-3.7 3-5.5 3.6-9.2 2 1.2 3 3 3.2 4.8 1-.8 1.6-2 1.8-3.3 2.3 1.9 4.4 4.6 4.4 7.7 0 3.5-2.5 6.3-6.5 6.3Z',
  drop: 'M12 3.5s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11Z',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z',
  steps:
    'M8 4.5c1.7 0 2.5 1.8 2.5 4s-.8 4-2.5 4-2.5-1.8-2.5-4 .8-4 2.5-4ZM6 15h4.5v2a2.2 2.2 0 0 1-4.5 0v-2ZM16 7.5c1.7 0 2.5 1.8 2.5 4s-.8 4-2.5 4-2.5-1.8-2.5-4 .8-4 2.5-4ZM14 18h4.5v1a2.2 2.2 0 0 1-4.5 0v-1Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4',
  card: 'M3.5 6.5h17v11h-17zM3.5 10h17M7 14.5h4',
  chat: 'M4.5 5.5h15v10h-8l-4.5 3.5v-3.5h-2.5zM8 9.5h8M8 12.5h5',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, label }: { name: IconName; size?: number; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
