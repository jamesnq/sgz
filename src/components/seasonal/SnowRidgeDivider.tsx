import React from 'react'
import { cn } from '@/utilities/ui'

export function SnowRidgeDivider({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('relative w-full h-px pointer-events-none select-none', className)}
      style={{
        background:
          'linear-gradient(90deg, transparent 0%, hsl(214 32% 28%) 15%, hsl(204 86% 78% / 0.55) 50%, hsl(214 32% 28%) 85%, transparent 100%)',
      }}
    />
  )
}
