/** The checklist and blue check mark, shared with the favicon and app icons. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden className="shrink-0">
      <rect width="120" height="120" rx="32" fill="#07133f" />
      <path d="M24 46h53M24 68h25" fill="none" stroke="#f8fafc" strokeWidth="13" strokeLinecap="round" />
      <path d="m67 68 11 11 25-28" fill="none" stroke="#0794f6" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
