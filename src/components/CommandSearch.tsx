'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, BookOpen, Flame, Gamepad2, Loader2, Search, Tag } from 'lucide-react'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { VisuallyHidden } from '@/components/ui/visually-hidden'
import { Media } from '@/components/Media'
import { config } from '@/config'
import type { Product } from '@/payload-types'
import { formatPrice } from '@/utilities/formatPrice'
import { Routes } from '@/utilities/routes'
import { productIndex } from '@/utilities/searchIndexes'

export const OPEN_COMMAND_SEARCH_EVENT = 'sgz:open-command-search'

export function openCommandSearch() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(OPEN_COMMAND_SEARCH_EVENT))
  }
}

interface SearchHit extends Pick<Product, 'id' | 'name' | 'slug' | 'image' | 'minPrice' | 'maxDiscount'> {
  objectID?: string
}

const QUICK_LINKS = [
  {
    label: 'Xem tất cả sản phẩm',
    href: Routes.PRODUCTS,
    icon: Gamepad2,
  },
  {
    label: 'Game bán chạy nhất',
    href: `${Routes.PRODUCTS}?products%5BsortBy%5D=${productIndex}%3Asold%3Adesc`,
    icon: Flame,
  },
  {
    label: 'Sản phẩm đang giảm giá',
    href: `${Routes.PRODUCTS}?products%5BsortBy%5D=${productIndex}%3AmaxDiscount%3Adesc`,
    icon: Tag,
  },
  {
    label: 'Bài viết và hướng dẫn',
    href: Routes.POSTS,
    icon: BookOpen,
  },
]

export function CommandSearchDialog() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((prev) => !prev)
      }
    }

    const handleOpen = () => setOpen(true)

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener(OPEN_COMMAND_SEARCH_EVENT, handleOpen)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener(OPEN_COMMAND_SEARCH_EVENT, handleOpen)
    }
  }, [])

  useEffect(() => {
    const trimmed = query.trim()
    if (!open || !trimmed) {
      setHits([])
      setLoading(false)
      setError(null)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError(null)
      try {
        const host = config.NEXT_PUBLIC_MEILI_HOST.replace(/\/$/, '')
        const res = await fetch(`${host}/indexes/${productIndex}/search`, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(config.NEXT_PUBLIC_MEILI_SEARCH_KEY
              ? { Authorization: `Bearer ${config.NEXT_PUBLIC_MEILI_SEARCH_KEY}` }
              : {}),
          },
          body: JSON.stringify({
            q: trimmed,
            limit: 8,
            filter: "status = 'PUBLIC'",
            attributesToRetrieve: ['id', 'name', 'slug', 'image', 'minPrice', 'maxDiscount'],
          }),
        })

        if (!res.ok) {
          throw new Error('Search request failed')
        }

        const data = (await res.json()) as { hits?: SearchHit[] }
        setHits(data.hits ?? [])
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setHits([])
          setError('Không thể tìm kiếm lúc này. Nhấn Enter để chuyển sang trang sản phẩm.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }, 200)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [open, query])

  const navigate = (href: string) => {
    setOpen(false)
    setQuery('')
    router.push(href)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden p-0 max-w-xl border-border bg-popover shadow-2xl">
        <VisuallyHidden>
          <DialogTitle>Tìm kiếm nhanh sản phẩm</DialogTitle>
          <DialogDescription>Nhập tên game hoặc dịch vụ để tìm kiếm nhanh.</DialogDescription>
        </VisuallyHidden>
        <Command
          shouldFilter={false}
          className="bg-popover text-popover-foreground"
        >
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Tìm game, key Steam, gói nạp..."
            className="h-12 text-sm text-foreground placeholder:text-muted-foreground"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim() && hits.length === 0 && !loading) {
                e.preventDefault()
                navigate(`${Routes.PRODUCTS}?q=${encodeURIComponent(query.trim())}`)
              }
            }}
          />
          <CommandList className="max-h-[360px] p-1">
            {loading && (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Đang tìm kiếm...</span>
              </div>
            )}

            {!loading && error && (
              <div className="px-4 py-6 text-center text-sm text-muted-foreground">{error}</div>
            )}

            {!loading && !error && query.trim() && hits.length === 0 && (
              <CommandEmpty className="py-8 text-center text-sm text-muted-foreground">
                Không tìm thấy sản phẩm cho &ldquo;{query.trim()}&rdquo;.
              </CommandEmpty>
            )}

            {!loading && hits.length > 0 && (
              <CommandGroup heading="Sản phẩm">
                {hits.map((hit) => {
                  const href = hit.slug ? Routes.product(hit.slug) : Routes.PRODUCTS
                  const discount = hit.maxDiscount || 0
                  return (
                    <CommandItem
                      key={hit.id ?? hit.objectID ?? hit.slug}
                      value={hit.name}
                      onSelect={() => navigate(href)}
                      className="flex items-center gap-3 rounded-lg px-2.5 py-2 cursor-pointer data-[selected=true]:bg-surface-hover"
                    >
                      <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded-md bg-surface-inset">
                        {hit.image ? (
                          <Media
                            resource={hit.image}
                            alt={hit.name}
                            className="h-full w-full"
                            imgClassName="h-full w-full object-cover"
                            size="64px"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                            <Search className="size-3.5" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{hit.name}</p>
                        <div className="flex items-center gap-2 text-xs tabular-nums">
                          <span className="font-semibold text-primary-text">
                            {formatPrice(hit.minPrice || 0)}
                          </span>
                          {discount > 0 && (
                            <span className="product-discount-badge rounded px-1 py-0.5 text-[10px] font-bold">
                              -{discount.toFixed(0)}%
                            </span>
                          )}
                        </div>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </CommandItem>
                  )
                })}
                <CommandItem
                  value="__view_all__"
                  onSelect={() =>
                    navigate(`${Routes.PRODUCTS}?q=${encodeURIComponent(query.trim())}`)
                  }
                  className="mt-1 justify-center rounded-lg py-2 text-xs font-semibold text-primary-text cursor-pointer data-[selected=true]:bg-surface-hover"
                >
                  Xem tất cả kết quả cho &ldquo;{query.trim()}&rdquo;
                </CommandItem>
              </CommandGroup>
            )}

            {!query.trim() && (
              <CommandGroup heading="Lối tắt">
                {QUICK_LINKS.map((item) => (
                  <CommandItem
                    key={item.href}
                    value={item.label}
                    onSelect={() => navigate(item.href)}
                    className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm text-foreground cursor-pointer data-[selected=true]:bg-surface-hover"
                  >
                    <item.icon className="size-4 text-primary-text shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            <CommandSeparator className="my-1" />
            <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-muted-foreground">
              <span>Dùng phím mũi tên để chọn, Enter để mở</span>
              <kbd className="rounded border border-border bg-surface-inset px-1.5 py-0.5 font-mono text-[10px]">
                ESC
              </kbd>
            </div>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
