/** Tanda MNB: lambung kapal pada petak bersudut potong, garis air merah. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0">
      <path d="M1 1h30l8 8v30H1z" fill="var(--ink)" />
      <path d="M8 21h24l-4 9H12z" fill="none" stroke="var(--paper)" strokeWidth="1.8" strokeLinejoin="miter" />
      <path d="M14 21v-6h8v6M18 15v-4h3v4" fill="none" stroke="var(--paper)" strokeWidth="1.6" />
      <path d="M9.500 25.500q2.500-2 5 0t5 0 5 0 3.500 0" fill="none" stroke="var(--accent)" strokeWidth="2" />
    </svg>
  );
}
