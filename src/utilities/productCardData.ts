import type { Product } from '@/payload-types'

/**
 * The only product fields a public product card may receive.
 *
 * Product cards render inside client components, so everything passed to them is serialized
 * into the page HTML. Queries that use `overrideAccess` skip field-level read rules, which
 * would otherwise publish variant `fixedStock`, supplier and staff notes to every visitor.
 */
export const productCardSelect = {
  slug: true,
  name: true,
  image: true,
  minPrice: true,
  maxDiscount: true,
  sold: true,
} as const

export type ProductCardData = Pick<Product, 'id' | keyof typeof productCardSelect>

export const toProductCardData = (product: ProductCardData): ProductCardData => ({
  id: product.id,
  slug: product.slug,
  name: product.name,
  image: product.image,
  minPrice: product.minPrice,
  maxDiscount: product.maxDiscount,
  sold: product.sold,
})
