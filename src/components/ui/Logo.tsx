/** Two interlocking steps that form an S. Same artwork as public/favicon.svg. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0">
      <rect width="64" height="64" rx="17" fill="#2B50E2" />
      <g transform="translate(8.5 0) skewX(-15)">
        <path d="M23 14h26a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4H33v5.5H23a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6Z" fill="#fff" />
        <path d="M43 50H17a4 4 0 0 1-4-4v-5a4 4 0 0 1 4-4h16v-5.500h10a6 6 0 0 1 6 6V44a6 6 0 0 1-6 6Z" fill="#D5F74A" />
      </g>
    </svg>
  )
}
