import type { Media, Post, Product } from '@/payload-types'
import { getProductWhereClause } from '@/utilities/productFilters'
import { escapeXml, normalizeBaseUrl, toAbsoluteUrl } from '@/utilities/siteEntity'
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

export const dynamic = 'force-dynamic'

interface SitemapEntry {
  url: string
  lastModified: string
  changeFrequency: string
  priority: number
  images: Array<{ url: string; title: string; caption: string }>
}

async function fetchAllPublicProducts(payload: Awaited<ReturnType<typeof getPayload>>) {
  const allDocs: Array<Pick<Product, 'slug' | 'name' | 'image' | 'updatedAt' | 'createdAt'>> = []
  let page = 1
  const limit = 200

  while (page <= 50) {
    const res = await payload.find({
      collection: 'products',
      where: getProductWhereClause(),
      depth: 1,
      limit,
      page,
      overrideAccess: true,
      select: {
        slug: true,
        name: true,
        image: true,
        updatedAt: true,
        createdAt: true,
      },
    })

    allDocs.push(...res.docs)
    if (!res.hasNextPage) break
    page += 1
  }

  return allDocs
}

async function fetchAllPublishedPosts(payload: Awaited<ReturnType<typeof getPayload>>) {
  const allDocs: Array<Pick<Post, 'slug' | 'title' | 'image' | 'updatedAt' | 'createdAt'>> = []
  let page = 1
  const limit = 200

  while (page <= 50) {
    const res = await payload.find({
      collection: 'posts',
      where: { _status: { equals: 'published' } },
      depth: 1,
      limit,
      page,
      overrideAccess: true,
      select: {
        slug: true,
        title: true,
        image: true,
        updatedAt: true,
        createdAt: true,
      },
    })

    allDocs.push(...res.docs)
    if (!res.hasNextPage) break
    page += 1
  }

  return allDocs
}

const getSitemapEntries = unstable_cache(
  async (rawSiteUrl: string) => {
    const siteUrl = normalizeBaseUrl(rawSiteUrl)
    const payload = await getPayload({ config: configPromise })

    const [products, posts] = await Promise.all([
      fetchAllPublicProducts(payload),
      fetchAllPublishedPosts(payload),
    ])

    const productEntries: SitemapEntry[] = products
      .filter((product) => Boolean(product.slug))
      .map((product) => {
        const entry: SitemapEntry = {
          url: `${siteUrl}/products/${product.slug}`,
          lastModified: new Date(product.updatedAt || product.createdAt).toISOString(),
          changeFrequency: 'daily',
          priority: 0.8,
          images: [],
        }

        const media = product.image as Media | number | null | undefined
        if (media && typeof media === 'object' && media.url) {
          const imageUrl = toAbsoluteUrl(media.url, siteUrl)
          if (imageUrl) {
            entry.images.push({
              url: imageUrl,
              title: product.name || 'SubGameZone',
              caption: '',
            })
          }
        }

        return entry
      })

    const postEntries: SitemapEntry[] = posts
      .filter((post) => Boolean(post.slug))
      .map((post) => {
        const entry: SitemapEntry = {
          url: `${siteUrl}/posts/${post.slug}`,
          lastModified: new Date(post.updatedAt || post.createdAt).toISOString(),
          changeFrequency: 'weekly',
          priority: 0.7,
          images: [],
        }

        const media = post.image as Media | number | null | undefined
        if (media && typeof media === 'object' && media.url) {
          const imageUrl = toAbsoluteUrl(media.url, siteUrl)
          if (imageUrl) {
            entry.images.push({
              url: imageUrl,
              title: post.title || 'SubGameZone',
              caption: '',
            })
          }
        }

        return entry
      })

    const now = new Date().toISOString()
    const staticPages: SitemapEntry[] = [
      { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0, images: [] },
      {
        url: `${siteUrl}/products`,
        lastModified: now,
        changeFrequency: 'daily',
        priority: 0.9,
        images: [],
      },
      {
        url: `${siteUrl}/posts`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
        images: [],
      },
      {
        url: `${siteUrl}/info/about`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.6,
        images: [],
      },
      {
        url: `${siteUrl}/info/warranty`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.7,
        images: [],
      },
      {
        url: `${siteUrl}/info/faq`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.7,
        images: [],
      },
      {
        url: `${siteUrl}/info/contact`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.6,
        images: [],
      },
      {
        url: `${siteUrl}/info/terms`,
        lastModified: now,
        changeFrequency: 'yearly',
        priority: 0.4,
        images: [],
      },
      {
        url: `${siteUrl}/info/privacy`,
        lastModified: now,
        changeFrequency: 'yearly',
        priority: 0.4,
        images: [],
      },
    ]

    const entries = [...staticPages, ...productEntries, ...postEntries]

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries
  .map(
    (entry) => `  <url>
    <loc>${escapeXml(entry.url)}</loc>
    <lastmod>${escapeXml(entry.lastModified)}</lastmod>
    <changefreq>${escapeXml(entry.changeFrequency)}</changefreq>
    <priority>${entry.priority}</priority>${entry.images
      .map(
        (image) => `
    <image:image>
      <image:loc>${escapeXml(image.url)}</image:loc>${
        image.title ? `\n      <image:title><![CDATA[${image.title.replaceAll(']]>', ']]]]><![CDATA[>')}]]></image:title>` : ''
      }
    </image:image>`,
      )
      .join('')}
  </url>`,
  )
  .join('\n')}
</urlset>`
  },
  ['server-sitemap-xml-v2'],
  { revalidate: 3600, tags: ['products-sitemap', 'posts-list'] },
)

export async function GET(): Promise<Response> {
  const siteUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'https://subgamezone.com'
  const xml = await getSitemapEntries(siteUrl)

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  })
}
