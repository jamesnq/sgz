import type { Metadata } from 'next'
import type { Config, Media, Product, ProductVariant } from '../payload-types'

import { config } from '@/config'
import calculateDiscountPercentage from './calculateDiscountPercentage'
import { ogDefaultImage, SITE_DESCRIPTION } from './constants'
import { formatPrice } from './formatPrice'
import { getServerSideURL } from './getURL'
import { mergeOpenGraph } from './mergeOpenGraph'
import {
  CANONICAL_BRAND_NAME,
  normalizeBaseUrl,
  stripBrandSuffix,
  toAbsoluteUrl,
} from './siteEntity'
import { textOnly } from '@/components/RichText/textOnly'

type MetadataImage = {
  url: string
  secureUrl?: string
  alt?: string
  type?: string
  width?: number
  height?: number
}

const isUnsupportedSocialImage = (url?: string | null, type?: string | null) => {
  return type === 'image/avif' || Boolean(url?.toLowerCase().endsWith('.avif'))
}

/**
 * Extracts a valid image URL from a Media object or returns a fallback URL
 * @param image - The image object or ID to process
 * @returns A complete URL string for the image
 */
const getImage = (image?: Media | Config['db']['defaultIDType'] | null): MetadataImage => {
  const serverUrl = normalizeBaseUrl(getServerSideURL())
  const fallbackUrl = toAbsoluteUrl(ogDefaultImage, serverUrl)
  const fallbackImage = {
    url: fallbackUrl,
    secureUrl: fallbackUrl,
    width: 1200,
    height: 630,
    alt: CANONICAL_BRAND_NAME,
    type: 'image/png',
  }

  if (!image) {
    return fallbackImage
  }

  if (typeof image === 'object' && 'url' in image) {
    const candidates = [
      {
        url: image.sizes?.og?.url,
        width: image.sizes?.og?.width || 1200,
        height: image.sizes?.og?.height || 630,
        type: image.sizes?.og?.mimeType,
      },
      {
        url: image.url,
        width: image.width || 1200,
        height: image.height || 630,
        type: image.mimeType,
      },
    ]

    const candidate = candidates.find(
      ({ type, url }) => url && !isUnsupportedSocialImage(url, type),
    )
    if (!candidate?.url) return fallbackImage

    const imageUrl = toAbsoluteUrl(candidate.url, serverUrl)
    return {
      url: imageUrl,
      secureUrl: imageUrl,
      width: candidate.width,
      height: candidate.height,
      alt: image.alt || CANONICAL_BRAND_NAME,
      type: candidate.type || undefined,
    }
  }

  return fallbackImage
}

const getVariantID = (variant?: string | number | null): string | null => {
  if (typeof variant === 'number') {
    return Number.isFinite(variant) && variant > 0 ? String(variant) : null
  }

  const value = variant?.trim()
  return value || null
}

/**
 * Generates default metadata for pages without specific metadata
 * @returns Standard Metadata object with default values
 */
export const defaultMetadata = (): Metadata => {
  const serverUrl = normalizeBaseUrl(getServerSideURL())
  const defaultImage = getImage()
  const title = `${CANONICAL_BRAND_NAME} - Key Steam, tài khoản Steam Offline, nạp game`
  const description = SITE_DESCRIPTION

  return {
    title: {
      absolute: title,
    },
    description,
    alternates: {
      canonical: serverUrl,
    },
    ...mergeOpenGraph({
      title,
      description,
      images: [defaultImage],
      url: serverUrl,
    }),
  }
}

/**
 * Generates a description for a product variant including price and discount information
 * @param productVariant - The product variant to describe
 * @param baseDescription - Optional base description to append to
 * @returns Formatted description string with price and discount details
 */
const generateVariantDescription = (
  productVariant: ProductVariant,
  baseDescription: string = '',
): string => {
  const discountPercentage = calculateDiscountPercentage(
    productVariant.originalPrice,
    productVariant.price,
  )

  const priceInfo = `Giá: ${formatPrice(productVariant.price)}`

  const discountInfo =
    discountPercentage > 0
      ? ` (Giá gốc: ${formatPrice(productVariant.originalPrice)}, Giảm ${Math.round(discountPercentage)}%)`
      : ''

  return `${priceInfo}${discountInfo}${baseDescription ? '. ' + baseDescription : ''}`
}

/**
 * Interface for generateMeta function arguments
 */
interface GenerateMetaArgs {
  doc: Partial<Product> | null
  variant?: string | number | null
}

/**
 * Generates metadata for a product or product variant page
 * @param args - Object containing the product document and variant ID
 * @returns Metadata object with title, description and OpenGraph data
 */
export const generateMeta = async ({ doc, variant }: GenerateMetaArgs): Promise<Metadata> => {
  const serverUrl = normalizeBaseUrl(getServerSideURL())
  if (!doc) {
    return defaultMetadata()
  }

  const variantID = getVariantID(variant)

  // Find the selected product variant if variant ID is provided
  const productVariant =
    variantID && doc.variants
      ? (doc.variants.find(
          (v): v is ProductVariant => typeof v === 'object' && String(v.id) === variantID,
        ) as ProductVariant | undefined)
      : undefined

  // Generate the URL path
  const urlPath = Array.isArray(doc.slug) ? doc.slug.join('/') : doc.slug || ''
  const canonicalUrl = `${serverUrl}/products/${urlPath}`
  const pageUrl = `${canonicalUrl}${productVariant ? `?variant=${encodeURIComponent(String(productVariant.id))}` : ''}`

  // When urlPath exists, omit openGraph.images so Next.js natively attaches the sibling
  // dynamic 1200x630 PNG `opengraph-image.tsx` route with its generated metadata URL.
  const fallbackOgImage = urlPath
    ? undefined
    : getImage(productVariant?.meta?.image || productVariant?.image || doc.meta?.image || doc.image)

  // Determine the title WITHOUT duplicating the brand suffix (layout title.template appends it once)
  let title = stripBrandSuffix(productVariant?.name || doc.name || '')
  if (productVariant?.meta?.title) {
    title = stripBrandSuffix(productVariant.meta.title)
  } else if (doc.meta?.title) {
    const cleanDocMetaTitle = stripBrandSuffix(doc.meta.title)
    title =
      productVariant && !cleanDocMetaTitle.toLowerCase().includes(productVariant.name.toLowerCase())
        ? `${productVariant.name} - ${cleanDocMetaTitle}`
        : cleanDocMetaTitle
  }

  // Generate description based on whether we have a variant or not
  let description = productVariant
    ? generateVariantDescription(productVariant, textOnly(doc.description))
    : textOnly(doc.description)

  if (productVariant?.meta?.description) {
    description = productVariant.meta.description
  } else if (doc.meta?.description && !productVariant) {
    description = doc.meta.description
  } else if (doc.meta?.description && productVariant) {
    description = generateVariantDescription(productVariant, doc.meta.description)
  }

  if (description && description.length > 160) {
    description = description.substring(0, 157) + '...'
  }

  const ogTitle = title ? `${title} | ${CANONICAL_BRAND_NAME}` : CANONICAL_BRAND_NAME

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    ...mergeOpenGraph(
      {
        title: ogTitle,
        description,
        ...(fallbackOgImage ? { images: [fallbackOgImage] } : {}),
        url: pageUrl,
      },
      { omitDefaultImages: Boolean(urlPath) },
    ),
  }
}
