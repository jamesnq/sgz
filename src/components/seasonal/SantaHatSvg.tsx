import React from 'react'
import { cn } from '@/utilities/ui'

export function SantaHatSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 30"
      fill="none"
      aria-hidden="true"
      className={cn('pointer-events-none select-none', className)}
    >
      <path d="M8 20C9.5 9 18 3.5 29.5 7C33.5 8.2 35.5 11.2 36 14.5C32.5 12.2 28.5 12.6 25.5 15.2L22.5 20H8Z" fill="#e11d48" />
      <path d="M12.5 19.5C14 11.5 20.5 7.5 29 9C24 9.6 19.8 13.3 18.2 19.5H12.5Z" fill="#be123c" opacity="0.55" />
      <rect x="4.5" y="18.5" width="21" height="5.5" rx="2.75" fill="#f8fafc" />
      <circle cx="36" cy="15.5" r="3.4" fill="#f8fafc" />
    </svg>
  )
}
