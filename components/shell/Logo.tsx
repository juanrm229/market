export function Logo({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0">
      <rect x="0.5" y="0.5" width="39" height="39" rx="12" fill="var(--pill)" />
      <path d="M9 24.5h22l-3.2 5.6a2 2 0 0 1-1.7 1H13.9a2 2 0 0 1-1.7-1L9 24.5Z" fill="var(--accent)" />
      <path d="M20 8.5v13M20 9.5l7.5 9.5H20" stroke="var(--pill-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
