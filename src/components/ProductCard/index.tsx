import React from 'react'
import Link from 'next/link'
import { Flame, ShoppingCart, Zap } from 'lucide-react'
import { Media } from '@/components/Media'
import { Product, ProductVariant } from '@/payload-types'
import { formatPrice } from '@/utilities/formatPrice'
import { formatSold } from '@/utilities/formatSold'
import { Routes } from '@/utilities/routes'
import { cn } from '@/utilities/ui'

function getDeliveryState(product: Product): 'instant' | 'stopped' | 'default' {
  if (product.status === 'STOPPED') return 'stopped'

  const variants = product.variants
  if (Array.isArray(variants) && variants.length > 0 && typeof variants[0] === 'object') {
    const publicVariants = (variants as ProductVariant[]).filter((v) => v && v.status !== 'PRIVATE')
    if (publicVariants.some((v) => v.status === 'AVAILABLE')) return 'instant'
    if (publicVariants.length > 0 && publicVariants.every((v) => v.status === 'STOPPED')) {
      return 'stopped'
    }
  }

  return 'default'
}

export const ProductCard = ({
  product,
  compact = false,
  className,
}: {
  product: Product
  compact?: boolean
  className?: string
}) => {
  const discount = product.maxDiscount || 0
  const salePrice = product.minPrice || 0
  const originalPrice = discount > 0 ? Math.round(salePrice / (1 - discount / 100)) : salePrice
  const productHref = product.slug ? Routes.product(product.slug) : '#'
  const deliveryState = getDeliveryState(product)

  return (
    <article className={cn('group flex flex-col h-full', className)}>
      <div
        className={cn(
          'product-card-media relative aspect-video shrink-0 overflow-hidden rounded-xl bg-card transition-shadow duration-300',
          compact ? 'mb-2.5' : 'mb-3',
        )}
      >
        <Link
          href={productHref}
          aria-label={`Xem ${product.name}`}
          className="block h-full w-full cursor-pointer"
        >
          <Media
            resource={product.image}
            alt={product.name}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            size="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
          />
        </Link>

        {discount > 0 && (
          <div className="product-discount-badge absolute top-2.5 left-2.5 z-10 rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums leading-tight shadow-sm">
            -{discount.toFixed(0)}%
          </div>
        )}

        {deliveryState === 'stopped' && (
          <div className="absolute top-2.5 right-2.5 z-10 rounded-md bg-background/85 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            Hết hàng
          </div>
        )}

        <div className="absolute bottom-2.5 right-2.5 z-20 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 transition-all duration-200">
          <Link
            href={productHref}
            aria-label={`Mua ${product.name}`}
            className="flex items-center justify-center rounded-xl bg-primary text-primary-foreground p-2.5 shadow-lg hover:bg-primary-hover transition-colors"
          >
            <ShoppingCart className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <Link href={productHref} className="mb-1 rounded-sm">
        <h3
          className={cn(
            'font-semibold text-foreground line-clamp-1 group-hover:text-primary-text transition-colors',
            compact ? 'text-sm' : 'text-[15px] leading-snug',
          )}
        >
          {product.name}
        </h3>
      </Link>

      <div className="text-[11px] text-muted-foreground mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium tabular-nums">
        <span className="inline-flex items-center gap-1">
          <Flame className="size-3 text-warning shrink-0" aria-hidden="true" />
          <span>Đã bán {formatSold(product.sold || 0)}</span>
        </span>
        {deliveryState === 'instant' && (
          <span className="inline-flex items-center gap-0.5 text-success">
            <Zap className="size-2.5 fill-current shrink-0" aria-hidden="true" />
            <span>Giao ngay</span>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-auto pt-0.5 tabular-nums">
        <span className={cn('text-primary-text font-bold', compact ? 'text-sm' : 'text-[15px]')}>
          {formatPrice(salePrice)}
        </span>
        {discount > 0 && (
          <span className="text-muted-foreground line-through text-xs">
            {formatPrice(originalPrice)}
          </span>
        )}
      </div>
    </article>
  )
}
