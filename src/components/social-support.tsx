'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Headset, MessageCircle, X } from 'lucide-react'
import { trackFunnelEvent } from '@/utilities/analytics'
import {
  CANONICAL_BRAND_NAME,
  DISCORD_URL,
  FACEBOOK_URL,
  MESSENGER_URL,
  WORKING_HOURS_TEXT,
} from '@/utilities/siteEntity'

export function SocialSupport() {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('touchstart', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const rowClass =
    'group flex items-center justify-between px-4 py-3 transition-colors duration-150 hover:bg-surface-hover focus-visible:bg-surface-hover'

  return (
    <div ref={containerRef} className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Popover Support Panel (flat list inside single container — no nested cards) */}
      <div
        aria-hidden={!isOpen}
        className={`mb-3 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl transition-all duration-200 ease-out origin-bottom-right ${
          isOpen
            ? 'visible translate-y-0 scale-100 opacity-100 pointer-events-auto'
            : 'invisible pointer-events-none translate-y-2 scale-95 opacity-0'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border bg-surface-inset px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary-text">
              <Headset className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Hỗ trợ khách hàng</h3>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping motion-reduce:animate-none rounded-full bg-success opacity-75"></span>
                  <span className="relative inline-flex size-2 rounded-full bg-success"></span>
                </span>
                <span className="text-xs font-medium text-success">Sẵn sàng hỗ trợ</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            tabIndex={isOpen ? 0 : -1}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
            aria-label="Đóng hộp thoại hỗ trợ"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Channels List */}
        <div className="divide-y divide-border/80">
          {/* Messenger Direct Option */}
          <a
            href={MESSENGER_URL}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={isOpen ? 0 : -1}
            onClick={() =>
              trackFunnelEvent('support_clicked', {
                channel: 'messenger',
                location: 'floating_widget',
              })
            }
            className={rowClass}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#0084FF] text-white">
                <svg className="size-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2C6.477 2 2 6.145 2 11.243c0 2.912 1.452 5.512 3.724 7.213V22l3.405-1.869c.909.252 1.872.388 2.871.388 5.523 0 10-4.145 10-9.276C22 6.145 17.523 2 12 2zm1.045 12.444-2.545-2.716-4.967 2.716 5.464-5.798 2.607 2.716 4.905-2.716-5.464 5.798z" />
                </svg>
              </div>
              <div className="min-w-0 text-left">
                <div className="text-sm font-medium text-foreground group-hover:text-primary-text transition-colors">
                  Messenger (m.me)
                </div>
                <div className="text-xs text-muted-foreground">Nhắn trực tiếp với nhân viên</div>
              </div>
            </div>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden="true" />
          </a>

          {/* Discord Option */}
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={isOpen ? 0 : -1}
            onClick={() =>
              trackFunnelEvent('support_clicked', {
                channel: 'discord',
                location: 'floating_widget',
              })
            }
            className={rowClass}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#5865F2] text-white">
                <svg className="size-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                </svg>
              </div>
              <div className="min-w-0 text-left">
                <div className="text-sm font-medium text-foreground group-hover:text-primary-text transition-colors">
                  Discord Server
                </div>
                <div className="text-xs text-muted-foreground">Cộng đồng và hỗ trợ kỹ thuật</div>
              </div>
            </div>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden="true" />
          </a>

          {/* Facebook Fanpage link */}
          <a
            href={FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={isOpen ? 0 : -1}
            onClick={() =>
              trackFunnelEvent('support_clicked', {
                channel: 'facebook',
                location: 'floating_widget',
              })
            }
            className={rowClass}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#1877F2] text-white">
                <svg className="size-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </div>
              <div className="min-w-0 text-left">
                <div className="text-sm font-medium text-foreground group-hover:text-primary-text transition-colors">
                  Facebook Fanpage
                </div>
                <div className="text-xs text-muted-foreground">Theo dõi ưu đãi và tin game</div>
              </div>
            </div>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden="true" />
          </a>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border bg-surface-inset px-4 py-2.5 text-xs text-muted-foreground">
          <span>Giờ trực: {WORKING_HOURS_TEXT}</span>
          <span className="font-medium text-foreground/80">{CANONICAL_BRAND_NAME}</span>
        </div>
      </div>

      {/* Main Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Đóng hỗ trợ' : 'Mở hỗ trợ'}
        className={`group relative flex items-center gap-2.5 rounded-full px-4 py-3 shadow-xl transition-colors duration-200 active:scale-95 cursor-pointer select-none ${
          isOpen
            ? 'border border-border bg-secondary text-foreground hover:bg-surface-hover'
            : 'bg-primary text-primary-foreground hover:bg-primary-hover'
        }`}
      >
        {isOpen ? (
          <>
            <X className="size-5 transition-transform duration-200 group-hover:rotate-90" aria-hidden="true" />
            <span className="text-sm font-medium">Đóng</span>
          </>
        ) : (
          <>
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping motion-reduce:animate-none rounded-full bg-success opacity-75"></span>
              <span className="relative inline-flex size-2.5 rounded-full bg-success"></span>
            </span>
            <MessageCircle className="size-5" aria-hidden="true" />
            <span className="text-sm font-semibold">Hỗ trợ</span>
          </>
        )}
      </button>
    </div>
  )
}
