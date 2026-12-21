'use client'

import React from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Product } from '@/payload-types'
import { Routes } from '@/utilities/routes'
import { ProductCard } from '@/components/ProductCard'

export const ProductGridSection = ({
  products,
  title,
  subtitle,
  viewAllLink,
}: {
  products: Product[]
  title: string
  subtitle?: string
  viewAllLink?: string
}) => {
  if (!products || products.length === 0) return null

  return (
    <section className="mb-16">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end mb-8 gap-4">
        <div className="flex-1 space-y-1.5">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              {title}
            </h2>
            <div className="h-px flex-1 bg-border/60 hidden sm:block"></div>
          </div>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        <Link
          href={viewAllLink || Routes.PRODUCTS || '#'}
          className="text-sm text-primary-text font-semibold flex items-center gap-1 hover:underline shrink-0 sm:ml-6"
        >
          Xem tất cả
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  )
}
