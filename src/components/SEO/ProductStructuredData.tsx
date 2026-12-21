import type { Product, ProductVariant } from '@/payload-types'
import { getServerSideURL } from '@/utilities/getURL'
import {
  CANONICAL_BRAND_NAME,
  normalizeBaseUrl,
  toAbsoluteUrl,
} from '@/utilities/siteEntity'
import React from 'react'
import { textOnly } from '../RichText/textOnly'

interface ProductStructuredDataProps {
  product: Product
  currency?: string
}

function safeTextOnly(data: unknown): string {
  if (!data || typeof data !== 'object') return ''
  try {
    return textOnly(data as any) || ''
  } catch {
    return ''
  }
}

export const ProductStructuredData: React.FC<ProductStructuredDataProps> = ({
  product,
  currency = 'VND',
}) => {
  if (!product) return null

  const serverUrl = normalizeBaseUrl(getServerSideURL())
  const orgId = `${serverUrl}/#organization`
  const productUrl = `${serverUrl}/products/${product.slug}`
  const priceValidUntil = new Date(new Date().setFullYear(new Date().getFullYear() + 1))
    .toISOString()
    .split('T')[0]

  const rawImageUrl =
    product.image && typeof product.image === 'object' && 'url' in product.image && product.image.url
      ? product.image.url
      : ''
  const imageUrl = toAbsoluteUrl(rawImageUrl, serverUrl)

  const digitalShippingDetails = {
    '@type': 'OfferShippingDetails',
    shippingRate: {
      '@type': 'MonetaryAmount',
      value: 0,
      currency,
    },
    shippingDestination: {
      '@type': 'DefinedRegion',
      addressCountry: 'VN',
    },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: {
        '@type': 'QuantitativeValue',
        minValue: 0,
        maxValue: 0,
        unitCode: 'DAY',
      },
      transitTime: {
        '@type': 'QuantitativeValue',
        minValue: 0,
        maxValue: 0,
        unitCode: 'DAY',
      },
    },
  }

  const returnPolicy = {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'VN',
    returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
    merchantReturnLink: `${serverUrl}/info/warranty`,
  }

  const seller = {
    '@type': ['Organization', 'OnlineStore'],
    '@id': orgId,
    name: CANONICAL_BRAND_NAME,
    url: serverUrl,
  }

  const publicVariants = (product.variants || []).filter(
    (v): v is ProductVariant => typeof v === 'object' && v !== null && v.status !== 'PRIVATE',
  )

  const mapVariantAvailability = (status: string) => {
    if (product.status !== 'PUBLIC') return 'https://schema.org/OutOfStock'
    if (status === 'AVAILABLE') return 'https://schema.org/InStock'
    if (status === 'ORDER') return 'https://schema.org/PreOrder'
    return 'https://schema.org/OutOfStock'
  }

  let offers: Record<string, unknown>

  if (publicVariants.length > 0) {
    const prices = publicVariants
      .map((v) => v.price)
      .filter((p): p is number => typeof p === 'number' && Number.isFinite(p))
    const lowPrice = prices.length > 0 ? Math.min(...prices) : product.minPrice || 0
    const highPrice = prices.length > 0 ? Math.max(...prices) : product.maxPrice || 0
    const hasInStock = publicVariants.some(
      (v) => v.status === 'AVAILABLE' || v.status === 'ORDER',
    )

    offers = {
      '@type': 'AggregateOffer',
      url: productUrl,
      priceCurrency: currency,
      lowPrice,
      highPrice,
      offerCount: publicVariants.length,
      availability:
        product.status === 'PUBLIC' && hasInStock
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      seller,
      offers: publicVariants.map((variant) => ({
        '@type': 'Offer',
        name: variant.name,
        sku: `${product.id}-${variant.id}`,
        url: `${productUrl}?variant=${encodeURIComponent(String(variant.id))}`,
        priceCurrency: currency,
        price: variant.price,
        priceValidUntil,
        itemCondition: 'https://schema.org/NewCondition',
        availability: mapVariantAvailability(variant.status),
        seller,
        shippingDetails: digitalShippingDetails,
        hasMerchantReturnPolicy: returnPolicy,
      })),
    }
  } else {
    offers = {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: currency,
      price: product.minPrice || 0,
      priceValidUntil,
      availability:
        product.status === 'PUBLIC'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller,
      shippingDetails: digitalShippingDetails,
      hasMerchantReturnPolicy: returnPolicy,
    }
  }

  const description = safeTextOnly(product.description)

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description:
      description ||
      `${product.name} - Mua tại ${CANONICAL_BRAND_NAME}, thanh toán VietQR không cần thẻ Visa.`,
    image: imageUrl ? [imageUrl] : undefined,
    sku: String(product.id),
    url: productUrl,
    offers,
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
      }}
    />
  )
}
