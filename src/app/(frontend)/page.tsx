import { CategoryGroup, Post, Product } from '@/payload-types'
import { defaultMetadata } from '@/utilities/generateMeta'
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import HomePageClient from './home-page.client'

export const dynamic = 'force-dynamic'
export const metadata = defaultMetadata()

// ─── Data types ───

export interface HomepageSection {
  group: CategoryGroup
  products: Product[]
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

        if (categoryIds.length === 0) return { group, products: [] }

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
        })

        return { group, products: docs as Product[] }
      }),
    )

    return sections.filter((s) => s.products.length > 0)
  },
  ['homepage-sections-v2'],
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
    })
    return docs as Product[]
  },
  ['homepage-featured-products'],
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

// ─── Dev offline preview fixture (never used in production or DB-connected runs) ───

function getOfflineHomePreviewData(): {
  posts: Post[]
  stats: { orders: number; users: number; products: number }
  sections: HomepageSection[]
  featuredProducts: Product[]
} {
  const now = new Date().toISOString()
  const makeMedia = (id: number, url: string, alt: string) => ({
    id,
    url,
    alt,
    width: 1200,
    height: 675,
    mimeType: url.endsWith('.webp') ? 'image/webp' : 'image/png',
    updatedAt: '',
    createdAt: now,
  })

  const makeProduct = (
    id: number,
    name: string,
    slug: string,
    minPrice: number,
    maxDiscount: number,
    sold: number,
    variantStatus: 'AVAILABLE' | 'ORDER' | 'STOPPED',
    img = '/herovideo_optimized.webp',
  ): Product =>
    ({
      id,
      name,
      slug,
      status: variantStatus === 'STOPPED' ? 'STOPPED' : 'PUBLIC',
      sold,
      minPrice,
      maxPrice: minPrice,
      maxDiscount,
      featured: id <= 3,
      image: makeMedia(id, img, name),
      variants: [
        {
          id: id * 10,
          product: id,
          name,
          status: variantStatus,
          price: minPrice,
          originalPrice:
            maxDiscount > 0 ? Math.round(minPrice / (1 - maxDiscount / 100)) : minPrice,
          min: 1,
          max: 5,
          sold,
          updatedAt: now,
          createdAt: now,
        },
      ],
      updatedAt: now,
      createdAt: now,
    }) as Product

  const featuredProducts: Product[] = [
    makeProduct(1, 'Black Myth: Wukong - Tài khoản Steam Offline', 'black-myth-wukong', 89000, 45, 1420, 'AVAILABLE'),
    makeProduct(2, 'Elden Ring Shadow of the Erdtree Edition', 'elden-ring-sote', 119000, 35, 980, 'AVAILABLE'),
    makeProduct(3, 'Brawlhalla - Gói 540 Mammoth Coins', 'brawlhalla-mammoth-coins', 169000, 15, 2340, 'ORDER', '/og-default.png'),
  ]

  const steamProducts: Product[] = [
    ...featuredProducts,
    makeProduct(4, 'Cyberpunk 2077 Ultimate Edition (Key Steam)', 'cyberpunk-2077-key', 429000, 40, 610, 'AVAILABLE'),
    makeProduct(5, 'Hollow Knight: Silksong - Steam Offline', 'hollow-knight-silksong', 59000, 25, 845, 'AVAILABLE'),
  ]

  const sections: HomepageSection[] = [
    {
      group: {
        id: 1,
        title: 'Game Steam & Nạp game phổ biến',
        slug: 'game-steam',
        icon: 'gamepad-2',
        homepageSubtitle: 'Key kích hoạt trực tiếp và tài khoản Offline giao tự động 24/7.',
        updatedAt: now,
        createdAt: now,
      } as CategoryGroup,
      products: steamProducts,
    },
  ]

  const posts: Post[] = [
    {
      id: 101,
      title: 'Hướng dẫn kích hoạt Key Steam và cài tài khoản Offline trong 3 phút',
      slug: 'huong-dan-kich-hoat-key-steam',
      image: makeMedia(101, '/herovideo_optimized.webp', 'Hướng dẫn kích hoạt Key Steam'),
      publishedAt: now,
      updatedAt: now,
      createdAt: now,
    } as Post,
    {
      id: 102,
      title: 'Cách nạp Mammoth Coins Brawlhalla qua VietQR không cần thẻ Visa',
      slug: 'cach-nap-mammoth-coins-brawlhalla',
      image: makeMedia(102, '/og-default.png', 'Nạp Mammoth Coins Brawlhalla'),
      publishedAt: now,
      updatedAt: now,
      createdAt: now,
    } as Post,
    {
      id: 103,
      title: 'Tổng hợp deal Steam Winter Sale đáng mua dưới 150.000đ',
      slug: 'deal-steam-winter-sale',
      image: makeMedia(103, '/herovideo_optimized.webp', 'Deal Steam Winter Sale'),
      publishedAt: now,
      updatedAt: now,
      createdAt: now,
    } as Post,
  ]

  return {
    posts,
    stats: { orders: 12480, users: 6320, products: 420 },
    sections,
    featuredProducts,
  }
}

// ─── Page component ───

export default async function Home() {
  if (process.env.NODE_ENV !== 'production' && process.env.PREVIEW_OFFLINE_UI === '1') {
    const preview = getOfflineHomePreviewData()
    return (
      <HomePageClient
        posts={preview.posts}
        stats={preview.stats}
        sections={preview.sections}
        featuredProducts={preview.featuredProducts}
      />
    )
  }

  const [posts, stats, sections, featuredProducts] = await Promise.all([
    getPosts(),
    getStats(),
    getHomepageSections(),
    getFeaturedProducts(),
  ])

  return (
    <HomePageClient
      posts={posts}
      stats={stats}
      sections={sections}
      featuredProducts={featuredProducts}
    />
  )
}
