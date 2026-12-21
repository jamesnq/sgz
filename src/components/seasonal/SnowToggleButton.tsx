'use client'

import React, { useEffect, useState } from 'react'
import { Snowflake } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/ui'
import { SNOW_PREF_KEY, SNOW_TOGGLE_EVENT } from './types'

export function SnowToggleButton({ className }: { className?: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      setReducedMotion(mq.matches)
      if (mq.matches) {
        setEnabled(false)
        return
      }
      try {
        setEnabled(window.localStorage.getItem(SNOW_PREF_KEY) !== '0')
      } catch {
        setEnabled(true)
      }
    }
    sync()
    mq.addEventListener('change', sync)
    window.addEventListener(SNOW_TOGGLE_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      mq.removeEventListener('change', sync)
      window.removeEventListener(SNOW_TOGGLE_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  if (reducedMotion || enabled === null) return null

  const toggle = () => {
    const next = !enabled
    setEnabled(next)
    try {
      window.localStorage.setItem(SNOW_PREF_KEY, next ? '1' : '0')
    } catch {
      // ignore storage errors in restricted WebViews
    }
    window.dispatchEvent(new Event(SNOW_TOGGLE_EVENT))
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-pressed={enabled}
      aria-label={enabled ? 'Tắt hiệu ứng tuyết rơi' : 'Bật hiệu ứng tuyết rơi'}
      title={enabled ? 'Tắt tuyết rơi' : 'Bật tuyết rơi'}
      className={cn(
        'size-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors',
        enabled && 'text-sky-300 hover:text-sky-200',
        className,
      )}
    >
      <Snowflake className={cn('size-4', !enabled && 'opacity-45')} aria-hidden="true" />
    </Button>
  )
}
