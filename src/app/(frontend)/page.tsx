import { Post } from '@/payload-types'
import { defaultMetadata } from '@/utilities/generateMeta'
import {
  productCardSelect,
  toProductCardData,
  type ProductCardData,
} from '@/utilities/productCardData'
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import HomePageClient from './home-page.client'
import { WebSiteSchema } from '@/components/SEO/WebSiteSchema'

export const metadata = defaultMetadata()

// ─── Data types ───

export interface HomepageSection {
  group: {
    id: number
    title: string
    homepageSubtitle?: string | null
    categoryTitles: string[]
  }
  products: ProductCardData[]
}

// ─── Data fetching ───

const getPosts = unstable_cache(
  async () => {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'posts',
      depth: 1,
      limit: 6,
      overrideAccess: true,
      where: { _status: { equals: 'published' } },
      sort: '-publishedAt',
    })
    return docs as Post[]
  },
  ['homepage-posts'],
  { tags: ['posts-list'], revalidate: 60 },
)

const getHomepageSections = unstable_cache(
  async (): Promise<HomepageSection[]> => {
    const payload = await getPayload({ config: configPromise })

    const { docs: groups } = await payload.find({
      collection: 'category-groups',
      where: { showOnHomepage: { equals: true } },
      sort: 'sortOrder',
      depth: 1,
      overrideAccess: true,
    })

    const sections = await Promise.all(
      groups.map(async (group) => {
        const categoryIds = (group.categories || [])
          .map((c: any) => (typeof c === 'object' ? c.id : c))
          .filter(Boolean)

        // Only what the client renders: the whole object is serialized into the page HTML
        const publicGroup: HomepageSection['group'] = {
          id: group.id,
          title: group.title,
          homepageSubtitle: group.homepageSubtitle,
          categoryTitles: (group.categories || [])
            .map((c) => (typeof c === 'object' ? c.title : ''))
            .filter(Boolean),
        }

        if (categoryIds.length === 0) return { group: publicGroup, products: [] }

        const { docs } = await payload.find({
          collection: 'products',
          depth: 1,
          limit: group.homepageLimit || 12,
          overrideAccess: true,
          where: {
            status: { equals: 'PUBLIC' },
            categories: { in: categoryIds },
          },
          sort: group.sortProducts || '-sold',
          select: productCardSelect,
        })

        return { group: publicGroup, products: docs.map(toProductCardData) }
      }),
    )

    return sections.filter((s) => s.products.length > 0)
  },
  ['homepage-sections-v3'],
  { tags: ['products-list', 'homepage-sections'], revalidate: 60 },
)

const getFeaturedProducts = unstable_cache(
  async () => {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'products',
      depth: 1,
      limit: 15,
      overrideAccess: true,
      where: {
        status: { equals: 'PUBLIC' },
        featured: { equals: true },
      },
      sort: '-sold',
      select: productCardSelect,
    })
    return docs.map(toProductCardData)
  },
  ['homepage-featured-products-v2'],
  { tags: ['products-list'], revalidate: 60 },
)

const getStats = unstable_cache(
  async () => {
    const payload = await getPayload({ config: configPromise })
    const [ordersCount, usersCount, productsCount] = await Promise.all([
      payload.count({ collection: 'orders', overrideAccess: true }),
      payload.count({ collection: 'users', overrideAccess: true }),
      payload.count({ collection: 'products', overrideAccess: true }),
    ])
    return {
      orders: ordersCount.totalDocs,
      users: usersCount.totalDocs,
      products: productsCount.totalDocs,
    }
  },
  ['homepage-stats'],
  { tags: ['stats'], revalidate: 3600 },
)

// ─── Page component ───

export default async function Home() {
  const [posts, stats, sections, featuredProducts] = await Promise.all([
    getPosts(),
    getStats(),
    getHomepageSections(),
    getFeaturedProducts(),
  ])

  return (
    <>
      <WebSiteSchema />
      <HomePageClient
        posts={posts}
        stats={stats}
        sections={sections}
        featuredProducts={featuredProducts}
      />
    </>
  )
}
