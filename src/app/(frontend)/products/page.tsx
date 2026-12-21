import type { Metadata } from 'next'
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import { BreadcrumbStructuredData } from '@/components/SEO/BreadcrumbStructuredData'
import type { Product } from '@/payload-types'
import { getServerSideURL } from '@/utilities/getURL'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { getProductWhereClause } from '@/utilities/productFilters'
import { CANONICAL_BRAND_NAME, normalizeBaseUrl } from '@/utilities/siteEntity'
import PageClient from './page.client'

export const dynamic = 'force-dynamic'

const serverUrl = normalizeBaseUrl(getServerSideURL())

export const metadata: Metadata = {
  title: 'Khám phá Sản phẩm',
  description: `Khám phá Key Steam bản quyền, tài khoản Steam Offline, gói nạp game và tài khoản số tại ${CANONICAL_BRAND_NAME}.`,
  alternates: {
    canonical: `${serverUrl}/products`,
  },
  ...mergeOpenGraph({
    title: `Khám phá Sản phẩm | ${CANONICAL_BRAND_NAME}`,
    description: `Khám phá Key Steam bản quyền, tài khoản Steam Offline, gói nạp game và tài khoản số tại ${CANONICAL_BRAND_NAME}.`,
    url: `${serverUrl}/products`,
  }),
}

const getInitialProducts = unstable_cache(
  async (): Promise<Product[]> => {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'products',
      where: getProductWhereClause(),
      sort: '-sold',
      limit: 24,
      depth: 1,
      overrideAccess: true,
      select: {
        id: true,
        slug: true,
        name: true,
        image: true,
        minPrice: true,
        maxPrice: true,
        maxDiscount: true,
        sold: true,
        status: true,
        categories: true,
      },
    })
    return docs as Product[]
  },
  ['products-page-initial-24'],
  { tags: ['products-list'], revalidate: 300 },
)

export default async function Page() {
  const initialProducts = await getInitialProducts()

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `Sản phẩm | ${CANONICAL_BRAND_NAME}`,
    url: `${serverUrl}/products`,
    description: `Danh sách Key Steam, tài khoản Steam Offline, nạp game và tài khoản số tại ${CANONICAL_BRAND_NAME}.`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: initialProducts.length,
      itemListElement: initialProducts
        .filter((p) => Boolean(p.slug))
        .map((product, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: `${serverUrl}/products/${product.slug}`,
          name: product.name,
        })),
    },
  }

  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: 'Trang chủ', item: '/' },
          { name: 'Sản phẩm', item: '/products' },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(collectionSchema).replace(/</g, '\\u003c'),
        }}
      />
      <PageClient initialProducts={initialProducts} />
    </>
  )
}
