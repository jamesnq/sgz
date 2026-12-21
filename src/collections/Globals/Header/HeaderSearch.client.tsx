'use client'

import React, { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { Configure, InstantSearch, useHits, useSearchBox } from 'react-instantsearch'

import { Input } from '@/components/ui/input'
import { instantSearchClient } from '@/utilities/meiliSearchClient'
import { productIndex } from '@/utilities/searchIndexes'
import { Routes } from '@/utilities/routes'
import { Product } from '@/payload-types'
import { Media } from '@/components/Media'
import { formatPrice } from '@/utilities/formatPrice'

function AutocompleteDropdown({
  onNavigate,
  inputTabIndex,
}: {
  onNavigate?: () => void
  inputTabIndex?: number
}) {
  const { hits } = useHits()
  const { query, refine } = useSearchBox()
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    if (query.trim()) {
      setIsOpen(false)
      onNavigate?.()
      router.push(`${Routes.PRODUCTS}?q=${encodeURIComponent(query.trim())}`)
    }
  }

  return (
    <div className="relative w-full">
      <form onSubmit={handleSearch} className="relative w-full">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <Input
          tabIndex={inputTabIndex}
          value={query}
          aria-label="Tìm kiếm sản phẩm"
          onChange={(e) => {
            refine(e.target.value)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false)
            }
          }}
          onBlur={() => {
            setTimeout(() => setIsOpen(false), 200)
          }}
          placeholder="Tìm game..."
          className="w-full bg-card border-border text-foreground placeholder:text-muted-foreground pl-9 rounded-xl focus-visible:ring-ring transition-colors h-10 text-sm"
        />
      </form>

      {isOpen && query.trim() && hits.length > 0 && (
        <div className="absolute top-12 left-0 right-0 bg-popover border border-border rounded-xl shadow-2xl p-1.5 z-50 max-h-[380px] overflow-y-auto">
          {hits.map((hit) => {
            const product = hit as unknown as Product
            return (
              <Link
                key={hit.objectID}
                href={product.slug ? Routes.product(product.slug) : '#'}
                className="flex items-center gap-3 p-2 hover:bg-surface-hover rounded-lg transition-colors cursor-pointer"
                onClick={() => setIsOpen(false)}
              >
                <div className="h-10 w-14 shrink-0 bg-surface-inset rounded-md overflow-hidden relative flex items-center justify-center">
                  {product.image ? (
                    <Media
                      resource={product.image}
                      alt={product.name}
                      className="w-full h-full"
                      imgClassName="object-cover absolute inset-0 w-full h-full"
                      size="56px"
                    />
                  ) : (
                    <Search className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  )}
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-sm font-medium text-foreground truncate">
                    {product.name}
                  </span>
                  {typeof product.minPrice === 'number' && product.minPrice > 0 && (
                    <span className="text-xs font-semibold text-primary-text tabular-nums">
                      {formatPrice(product.minPrice)}
                    </span>
                  )}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export const HeaderSearch = ({
  className,
  onNavigate,
  inputTabIndex,
}: {
  className?: string
  onNavigate?: () => void
  inputTabIndex?: number
}) => {
  return (
    <div className={className || 'hidden md:flex w-[200px] lg:w-[240px]'}>
      <InstantSearch
        indexName={productIndex}
        searchClient={instantSearchClient.searchClient as any}
      >
        <Configure hitsPerPage={5} filters="status = 'PUBLIC'" />
        <AutocompleteDropdown onNavigate={onNavigate} inputTabIndex={inputTabIndex} />
      </InstantSearch>
    </div>
  )
}
