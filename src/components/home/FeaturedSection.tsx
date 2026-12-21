'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Product } from '@/payload-types'
import { ProductCard } from '@/components/ProductCard'

export const FeaturedSection = ({ products }: { products: Product[] }) => {
  const [currentPage, setCurrentPage] = useState(0)
  const [itemsPerPage, setItemsPerPage] = useState(3)

  const maxProducts = useMemo(() => (products || []).slice(0, 15), [products])
  const numPages = Math.ceil(maxProducts.length / itemsPerPage)

  useEffect(() => {
    const updateItems = () => {
      if (window.innerWidth < 640) setItemsPerPage(1)
      else if (window.innerWidth < 1024) setItemsPerPage(2)
      else setItemsPerPage(3)
    }
    updateItems()
    window.addEventListener('resize', updateItems)
    return () => window.removeEventListener('resize', updateItems)
  }, [])

  useEffect(() => {
    if (currentPage >= numPages) setCurrentPage(0)
  }, [itemsPerPage, numPages, currentPage])

  const handlePrev = () => {
    setCurrentPage((prev) => (prev - 1 + numPages) % numPages)
  }

  const handleNext = () => {
    setCurrentPage((prev) => (prev + 1) % numPages)
  }

  if (!products || products.length === 0 || numPages === 0) return null

  const currentProducts = maxProducts.slice(
    currentPage * itemsPerPage,
    currentPage * itemsPerPage + itemsPerPage,
  )

  return (
    <section className="mb-16">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end mb-6 gap-4">
        <div className="flex-1 flex items-center gap-4">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
            Game nổi bật
          </h2>
          <div className="h-px flex-1 bg-border/60 hidden sm:block"></div>
        </div>
        {numPages > 1 && (
          <div className="flex items-center gap-2 mt-2 sm:mt-0 sm:ml-6 shrink-0 h-8 flex-wrap">
            {Array.from({ length: numPages }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setCurrentPage(i)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i === currentPage
                    ? 'w-8 bg-gold'
                    : 'w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60'
                } ${numPages > 10 ? 'w-1.5' : ''}`}
                aria-label={`Chuyển đến trang ${i + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {currentProducts.map((product) => (
          <div key={`${product.id}-${currentPage}`} className="h-full">
            <ProductCard product={product} />
          </div>
        ))}
      </div>

      {numPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-8">
          <button
            type="button"
            onClick={handlePrev}
            className="w-10 h-10 rounded-full bg-card border border-border hover:border-gold/60 hover:bg-gold/10 text-muted-foreground hover:text-gold flex items-center justify-center transition-colors"
            aria-label="Trang trước"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="w-10 h-10 rounded-full bg-card border border-border hover:border-gold/60 hover:bg-gold/10 text-muted-foreground hover:text-gold flex items-center justify-center transition-colors"
            aria-label="Trang sau"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </section>
  )
}
