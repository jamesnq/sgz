'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, Copy, Snowflake, X } from 'lucide-react'
import { cn } from '@/utilities/ui'
import type { ResolvedSiteSettings } from './types'

interface SeasonalPromoBannerProps {
  banner: ResolvedSiteSettings['promoBanner']
  seasonalTheme: ResolvedSiteSettings['seasonalTheme']
}

export function SeasonalPromoBanner({ banner, seasonalTheme }: SeasonalPromoBannerProps) {
  const storageKey = `sgz:promo-dismissed:${banner.voucherCode || banner.message}`
  const [dismissed, setDismissed] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(storageKey) === '1') {
        setDismissed(true)
      }
    } catch {
      // ignore
    }
  }, [storageKey])

  if (!banner.enabled || (!banner.message && !banner.voucherCode) || dismissed) {
    return null
  }

  const handleCopy = async () => {
    if (!banner.voucherCode) return
    try {
      await navigator.clipboard.writeText(banner.voucherCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = banner.voucherCode
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      } catch {
        // ignore
      }
      document.body.removeChild(textarea)
    }
  }

  const handleDismiss = () => {
    setDismissed(true)
    try {
      window.sessionStorage.setItem(storageKey, '1')
    } catch {
      // ignore
    }
  }

  const isChristmas = seasonalTheme === 'christmas'

  return (
    <div
      role="region"
      aria-label="Thông báo khuyến mãi"
      className={cn(
        'relative z-50 w-full border-b border-border/80 text-foreground',
        isChristmas ? 'bg-[#0c1526]' : 'bg-card',
      )}
    >
      <div className="mx-auto flex min-h-9 max-w-[1440px] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-9 py-1.5 text-xs">
        {banner.badge && (
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1 font-bold tracking-wider uppercase',
              isChristmas ? 'text-gold' : 'text-primary-text',
            )}
          >
            {isChristmas && <Snowflake className="size-3.5" aria-hidden="true" />}
            {banner.badge}
          </span>
        )}

        {banner.message && (
          <span className="text-foreground/90 font-medium text-center">{banner.message}</span>
        )}

        {banner.voucherCode && (
          <button
            type="button"
            onClick={handleCopy}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums transition-colors',
              isChristmas
                ? 'border-gold/45 bg-gold/10 text-gold hover:bg-gold/20'
                : 'border-primary/40 bg-primary/10 text-primary-text hover:bg-primary/20',
            )}
            aria-label={`Sao chép mã giảm giá ${banner.voucherCode}`}
          >
            <span>{banner.voucherCode}</span>
            {copied ? (
              <Check className="size-3" aria-hidden="true" />
            ) : (
              <Copy className="size-3" aria-hidden="true" />
            )}
            <span className="sr-only">{copied ? 'Đã sao chép' : 'Sao chép mã'}</span>
          </button>
        )}

        {banner.ctaLabel && banner.ctaHref && (
          <Link
            href={banner.ctaHref}
            className="shrink-0 font-semibold text-foreground underline hover:text-primary-text transition-colors"
          >
            {banner.ctaLabel}
          </Link>
        )}
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Ẩn thanh khuyến mãi"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground transition-colors"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}
