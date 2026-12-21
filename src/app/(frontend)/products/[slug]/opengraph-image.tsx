import configPromise from '@payload-config'
import { ImageResponse } from 'next/og'
import { getPayload } from 'payload'
import sharp from 'sharp'
import type { Media, Product, ProductVariant } from '@/payload-types'
import calculateDiscountPercentage from '@/utilities/calculateDiscountPercentage'
import { formatPrice } from '@/utilities/formatPrice'
import { getServerSideURL } from '@/utilities/getURL'
import { getProductWhereClause } from '@/utilities/productFilters'
import { CANONICAL_BRAND_NAME, normalizeBaseUrl, toAbsoluteUrl } from '@/utilities/siteEntity'

export const runtime = 'nodejs'
export const revalidate = 3600
export const alt = `${CANONICAL_BRAND_NAME} - Xem giá và ưu đãi sản phẩm`
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

let cachedFontRegular: ArrayBuffer | null = null
let cachedFontBold: ArrayBuffer | null = null

async function fetchGoogleFontSingleTtf(weight: 600 | 800): Promise<ArrayBuffer | null> {
  try {
    // Google Fonts CSS v1 returns a single TTF containing full Latin + Vietnamese glyphs
    const cssRes = await fetch(
      `https://fonts.googleapis.com/css?family=Be+Vietnam+Pro:${weight}&subset=vietnamese`,
      {
        signal: AbortSignal.timeout(3000),
      },
    )
    if (!cssRes.ok) return null
    const cssText = await cssRes.text()
    const match = cssText.match(/url\((https:\/\/[^)]+\.(?:ttf|otf|woff))\)/i)
    if (!match?.[1]) return null

    const fontRes = await fetch(match[1], {
      signal: AbortSignal.timeout(3000),
    })
    if (!fontRes.ok) return null
    return await fontRes.arrayBuffer()
  } catch {
    return null
  }
}

async function loadVietnameseFonts() {
  if (!cachedFontRegular) {
    const loaded = await fetchGoogleFontSingleTtf(600)
    if (loaded) cachedFontRegular = loaded
  }
  if (!cachedFontBold) {
    const loaded = await fetchGoogleFontSingleTtf(800)
    if (loaded) cachedFontBold = loaded
  }

  const fonts: Array<{ name: string; data: ArrayBuffer; weight: 600 | 800; style: 'normal' }> = []
  if (cachedFontRegular) {
    fonts.push({ name: 'Be Vietnam Pro', data: cachedFontRegular, weight: 600, style: 'normal' })
  }
  if (cachedFontBold) {
    fonts.push({ name: 'Be Vietnam Pro', data: cachedFontBold, weight: 800, style: 'normal' })
  }
  return fonts
}

async function fetchImageAsJpegDataUri(imageUrl: string): Promise<string | null> {
  if (!imageUrl) return null
  try {
    const res = await fetch(imageUrl, {
      signal: AbortSignal.timeout(3500),
    })
    if (!res.ok) return null
    const arrayBuffer = await res.arrayBuffer()
    const input = Buffer.from(arrayBuffer)
    // Convert WebP/AVIF/PNG to JPEG via sharp because Satori only reliably decodes JPEG/PNG
    const jpegBuffer = await sharp(input)
      .resize(1200, 630, { fit: 'cover', position: 'center' })
      .jpeg({ quality: 82 })
      .toBuffer()
    return `data:image/jpeg;base64,${jpegBuffer.toString('base64')}`
  } catch {
    return null
  }
}

async function loadProductSummary(slug: string) {
  try {
    const payload = await getPayload({ config: configPromise })
    const result = await payload.find({
      collection: 'products',
      limit: 1,
      depth: 1,
      overrideAccess: true,
      pagination: false,
      where: getProductWhereClause({ slug: { equals: slug } }),
      select: {
        id: true,
        name: true,
        slug: true,
        image: true,
        minPrice: true,
        maxPrice: true,
        maxDiscount: true,
        variants: true,
        status: true,
      },
    })
    return (result.docs[0] as Product | undefined) ?? null
  } catch {
    return null
  }
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const serverUrl = normalizeBaseUrl(getServerSideURL())
  const [product, fonts] = await Promise.all([loadProductSummary(slug), loadVietnameseFonts()])

  const fontFamily = fonts.length > 0 ? '"Be Vietnam Pro", sans-serif' : 'sans-serif'

  if (!product) {
    return new ImageResponse(
      (
        <div
          style={{
            width: 1200,
            height: 630,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '64px',
            background: '#0f0f13',
            color: '#f8fafc',
            fontFamily,
          }}
        >
          <div style={{ fontSize: 30, fontWeight: 800, color: '#ba9eff', marginBottom: 20 }}>
            {CANONICAL_BRAND_NAME}
          </div>
          <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.15, marginBottom: 20 }}>
            Key Steam, Steam Offline & Nạp Game
          </div>
          <div style={{ fontSize: 26, fontWeight: 600, color: '#cbd5e1' }}>
            Thanh toán VietQR 0% phí · Giao tự động 24/7
          </div>
        </div>
      ),
      {
        ...size,
        fonts,
      },
    )
  }

  const publicVariants = (product.variants || []).filter(
    (v): v is ProductVariant => typeof v === 'object' && v !== null && v.status !== 'PRIVATE',
  )
  const inStockVariants = publicVariants.filter(
    (v) => v.status === 'AVAILABLE' || v.status === 'ORDER',
  )
  const candidateVariants = inStockVariants.length > 0 ? inStockVariants : publicVariants
  const hasAutoDelivery = publicVariants.some((v) => v.status === 'AVAILABLE')

  let displayPrice = product.minPrice || 0
  let originalPrice = displayPrice
  let discountPercent = 0

  if (candidateVariants.length > 0) {
    const cheapest = [...candidateVariants].sort((a, b) => a.price - b.price)[0]
    if (cheapest) {
      displayPrice = cheapest.price
      originalPrice = cheapest.originalPrice
      discountPercent = Math.round(
        calculateDiscountPercentage(cheapest.originalPrice, cheapest.price) || 0,
      )
    }
  } else {
    discountPercent = Math.round(product.maxDiscount || 0)
    if (discountPercent > 0 && displayPrice > 0) {
      originalPrice = Math.round(displayPrice / (1 - discountPercent / 100))
    }
  }

  const rawMedia = product.image as Media | number | null | undefined
  const rawImageUrl =
    rawMedia && typeof rawMedia === 'object'
      ? rawMedia.sizes?.og?.url || rawMedia.url || ''
      : ''
  const absoluteImageUrl = toAbsoluteUrl(rawImageUrl, serverUrl)
  const bgDataUri = await fetchImageAsJpegDataUri(absoluteImageUrl)

  const badgeLabel = hasAutoDelivery ? 'Giao tự động 24/7' : 'Xử lý 09:30 - 23:00'
  const showFromPrefix =
    candidateVariants.length > 1 &&
    candidateVariants.some((v) => v.price !== displayPrice)

  return new ImageResponse(
    (
      <div
        style={{
          width: 1200,
          height: 630,
          display: 'flex',
          position: 'relative',
          background: '#0d0d14',
          fontFamily,
          overflow: 'hidden',
        }}
      >
        {bgDataUri && (
          <img
            src={bgDataUri}
            alt=""
            width={1200}
            height={630}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: 1200,
              height: 630,
              objectFit: 'cover',
              opacity: 0.48,
            }}
          />
        )}

        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            display: 'flex',
            background:
              'linear-gradient(90deg, rgba(11,11,18,0.96) 0%, rgba(11,11,18,0.88) 54%, rgba(11,11,18,0.42) 100%)',
          }}
        />

        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: 1200,
            height: 630,
            padding: '54px 60px',
          }}
        >
          {/* Top row: Brand + Auto-delivery badge */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 14,
                  height: 36,
                  borderRadius: 6,
                  background: '#8b5cf6',
                }}
              />
              <span style={{ fontSize: 30, fontWeight: 800, color: '#ffffff', letterSpacing: -0.5 }}>
                {CANONICAL_BRAND_NAME}
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '10px 22px',
                borderRadius: 999,
                background: hasAutoDelivery ? 'rgba(16,185,129,0.2)' : 'rgba(59,130,246,0.2)',
                border: hasAutoDelivery
                  ? '1.5px solid rgba(52,211,153,0.65)'
                  : '1.5px solid rgba(96,165,250,0.65)',
                color: hasAutoDelivery ? '#6ee7b7' : '#93c5fd',
                fontSize: 22,
                fontWeight: 600,
              }}
            >
              {badgeLabel}
            </div>
          </div>

          {/* Middle: Product Name */}
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 820, gap: 18 }}>
            <div
              style={{
                fontSize: product.name.length > 42 ? 48 : 58,
                fontWeight: 800,
                color: '#ffffff',
                lineHeight: 1.12,
                display: 'flex',
              }}
            >
              {product.name.length > 72 ? `${product.name.slice(0, 69)}...` : product.name}
            </div>
          </div>

          {/* Bottom: Price, discount pill & VietQR note */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              borderTop: '1px solid rgba(255,255,255,0.14)',
              paddingTop: 28,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {showFromPrefix && (
                  <span style={{ fontSize: 18, fontWeight: 600, color: '#a1a1aa', marginBottom: 4 }}>
                    Giá chỉ từ
                  </span>
                )}
                <span style={{ fontSize: 54, fontWeight: 800, color: '#c4b5fd', lineHeight: 1 }}>
                  {formatPrice(displayPrice, 'VND')}
                </span>
              </div>

              {discountPercent > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '8px 16px',
                      borderRadius: 10,
                      background: '#ff97b5',
                      color: '#380018',
                      fontSize: 28,
                      fontWeight: 800,
                    }}
                  >
                    -{discountPercent}%
                  </div>
                  {originalPrice > displayPrice && (
                    <span
                      style={{
                        fontSize: 22,
                        fontWeight: 600,
                        color: '#94a3b8',
                        textDecoration: 'line-through',
                      }}
                    >
                      {formatPrice(originalPrice, 'VND')}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                color: '#e2e8f0',
                fontSize: 21,
                fontWeight: 600,
              }}
            >
              <span>VietQR 0% phí · subgamezone.com</span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts,
    },
  )
}
