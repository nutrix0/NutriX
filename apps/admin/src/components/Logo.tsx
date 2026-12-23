/** The NutriX mark: cream serif N over a brass rule on forest (same as the app icon). */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#1f4a37" />
      <text x="32" y="43" textAnchor="middle" fontFamily="Georgia, serif" fontSize="36" fontWeight="600" fill="#fbf7ee">
        N
      </text>
      <rect x="20" y="49" width="24" height="2.5" rx="1" fill="#d7a24e" />
    </svg>
  );
}
