import { useId } from 'react'

import { cx } from '../lib/cx'

/** The FocusFlow logo: a focus ring with a calm wave running through it. */
export function FocusMark({ size = 24, className }: { size?: number; className?: string }) {
  const id = `ff-mark-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" className={cx('shrink-0', className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34D399" />
          <stop offset="1" stopColor="#818CF8" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#${id})`} />
      <circle cx="256" cy="256" r="132" fill="none" stroke="#fff" strokeWidth="26" />
      <path d="M124 256 Q190 176 256 256 T388 256" fill="none" stroke="#fff" strokeWidth="23" strokeLinecap="round" />
    </svg>
  )
}
