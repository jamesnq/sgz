'use client'
import { useEffect, useRef } from 'react'
import { Search } from 'lucide-react'
import type { SearchBoxProps } from 'react-instantsearch'
import { useSearchBox } from 'react-instantsearch'
import { Input } from '@/components/ui/input'
import { trackFunnelEvent } from '@/utilities/analytics'

export const SearchBox = (props: SearchBoxProps) => {
  const { refine, query } = useSearchBox(props)
  const lastTrackedRef = useRef('')

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2 || trimmed === lastTrackedRef.current) return

    const timer = window.setTimeout(() => {
      lastTrackedRef.current = trimmed
      trackFunnelEvent('search_performed', {
        query: trimmed,
        source: 'products_page',
      })
    }, 600)

    return () => window.clearTimeout(timer)
  }, [query])

  return (
    <div className="relative w-full">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
      <Input
        type="text"
        value={query}
        className="w-full bg-card border-border text-foreground placeholder:text-muted-foreground pl-10 h-11 rounded-xl focus-visible:ring-ring transition-colors pr-4"
        placeholder="Tìm kiếm sản phẩm..."
        onChange={(event) => refine(event.currentTarget.value)}
      />
    </div>
  )
}
