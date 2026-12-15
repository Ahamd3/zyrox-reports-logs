import { useId } from 'react'

/** The ZYROX "Z" mark: skewed block Z with the brand gradient and a soft glow. */
export function ZyroxMark({ className = 'h-14 w-14' }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`zmark-${id}`} x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="#a9f0ff" />
          <stop offset="38%" stopColor="#2ea8ff" />
          <stop offset="100%" stopColor="#0a63d8" />
        </linearGradient>
        <filter id={`zglow-${id}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g transform="skewX(-9) translate(9 0)" filter={`url(#zglow-${id})`}>
        <path d="M8 8 H52 L26 34 H52 V52 H8 V34 L34 8 Z" fill={`url(#zmark-${id})`} />
        <path d="M8 8 H52 L47 15 H14 Z" fill="#bff2ff" opacity="0.35" />
      </g>
    </svg>
  )
}

/** Filled severity glyph used inside the table badges (matches the design). */
export function SeverityIcon({ severity }: { severity: 'high' | 'medium' | 'low' }) {
  if (severity === 'low') {
    return (
      <svg viewBox="0 0 20 20" className="h-[15px] w-[15px]" aria-hidden="true">
        <circle cx="10" cy="10" r="9" fill="#00c1ff" />
        <rect x="9" y="5" width="2" height="6" rx="1" fill="#04142e" />
        <circle cx="10" cy="14" r="1.15" fill="#04142e" />
      </svg>
    )
  }
  const fill = severity === 'high' ? '#fe2b4f' : '#faad42'
  return (
    <svg viewBox="0 0 20 20" className="h-[15px] w-[15px]" aria-hidden="true">
      <path
        d="M11.3 2.4a1.5 1.5 0 0 0-2.6 0L1.4 15.6A1.5 1.5 0 0 0 2.7 18h14.6a1.5 1.5 0 0 0 1.3-2.4L11.3 2.4Z"
        fill={fill}
      />
      <rect x="9.1" y="7" width="1.8" height="5.2" rx="0.9" fill="#ffffff" />
      <circle cx="10" cy="14.6" r="1.05" fill="#ffffff" />
    </svg>
  )
}

/** The small red PDF badge used in Recent Reports. */
export function PdfFileIcon({ className = 'h-[22px] w-[18px]' }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 24 30" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`pdf-${id}`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#ff556e" />
          <stop offset="100%" stopColor="#d81b3c" />
        </linearGradient>
      </defs>
      <path
        d="M3 3.2A2.2 2.2 0 0 1 5.2 1h9.4L21 7.4v19.4A2.2 2.2 0 0 1 18.8 29H5.2A2.2 2.2 0 0 1 3 26.8V3.2Z"
        fill={`url(#pdf-${id})`}
      />
      <path d="M14.6 1 21 7.4h-6.4V1Z" fill="#ff9aa8" />
      <text
        x="12"
        y="21.5"
        textAnchor="middle"
        fontFamily="Inter Variable, Inter, sans-serif"
        fontSize="6.6"
        fontWeight="800"
        fill="#ffffff"
        letterSpacing="0.2"
      >
        PDF
      </text>
    </svg>
  )
}
