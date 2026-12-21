import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/config', () => ({
  config: {
    NEXT_PUBLIC_SITE_NAME: 'SubGameZone',
    NEXT_PUBLIC_SERVER_URL: 'https://subgamezone.com',
  },
}))
vi.mock('@/utilities/getURL', () => ({
  getServerSideURL: () => 'https://subgamezone.com',
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: vi.fn() }))
vi.mock('next/cache', () => ({
  unstable_cache: (fn: any) => fn,
}))

import robots from '@/app/robots'
import { defaultMetadata, generateMeta } from '@/utilities/generateMeta'
import {
  buildLlmsFullMarkdown,
  buildLlmsSummaryMarkdown,
  type LlmsCatalogData,
} from '@/utilities/llmsCatalog'
import { escapeXml, stripBrandSuffix, toAbsoluteUrl } from '@/utilities/siteEntity'

describe('SEO, GEO/AEO, and CRO helpers', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SERVER_URL', 'https://subgamezone.com')
  })

  it('strips duplicated brand suffixes cleanly', () => {
    expect(stripBrandSuffix('Elden Ring | Sub Game Zone')).toBe('Elden Ring')
    expect(stripBrandSuffix('Elden Ring | SubGameZone')).toBe('Elden Ring')
    expect(stripBrandSuffix('Elden Ring | SGZ')).toBe('Elden Ring')
    expect(stripBrandSuffix('Elden Ring')).toBe('Elden Ring')
  })

  it('resolves relative and S3 absolute URLs without double prefixing', () => {
    expect(toAbsoluteUrl('/media/a.webp', 'https://subgamezone.com/')).toBe(
      'https://subgamezone.com/media/a.webp',
    )
    expect(
      toAbsoluteUrl('https://sgz.s3.amazonaws.com/media/a.webp', 'https://subgamezone.com'),
    ).toBe('https://sgz.s3.amazonaws.com/media/a.webp')
  })

  it('escapes XML special characters for sitemap safety', () => {
    expect(escapeXml('https://subgamezone.com/a?b=1&c="2"')).toBe(
      'https://subgamezone.com/a?b=1&amp;c=&quot;2&quot;',
    )
  })

  it('uses absolute title on homepage and base canonical + dynamic OG on products', async () => {
    const homeMeta = defaultMetadata()
    expect(homeMeta.title).toEqual({
      absolute: 'SubGameZone - Key Steam, tài khoản Steam Offline, nạp game',
    })

    const productMeta = await generateMeta({
      doc: {
        id: 1,
        slug: 'black-myth-wukong',
        name: 'Black Myth: Wukong',
        meta: { title: 'Black Myth: Wukong | Sub Game Zone' },
        variants: [
          {
            id: 55,
            name: 'Steam Offline',
            price: 49000,
            originalPrice: 120000,
            status: 'AVAILABLE',
          } as any,
        ],
      },
      variant: '55',
    })

    expect(productMeta.title).toBe('Steam Offline - Black Myth: Wukong')
    expect(productMeta.alternates?.canonical).toBe(
      'https://subgamezone.com/products/black-myth-wukong',
    )
    expect(productMeta.openGraph?.url).toBe(
      'https://subgamezone.com/products/black-myth-wukong?variant=55',
    )
    // Images omitted so Next.js natively attaches sibling `opengraph-image.tsx`
    expect(productMeta.openGraph?.images).toBeUndefined()
  })

  it('allows AI crawlers and blocks MeiliSearch filter URLs on production host', () => {
    const config = robots()
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules]
    const aiRule = rules.find(
      (r) => Array.isArray(r.userAgent) && r.userAgent.includes('OAI-SearchBot'),
    )
    expect(aiRule).toBeDefined()
    expect(aiRule?.userAgent).toEqual(
      expect.arrayContaining([
        'OAI-SearchBot',
        'ChatGPT-User',
        'PerplexityBot',
        'Claude-SearchBot',
        'GPTBot',
        'ClaudeBot',
        'Google-Extended',
      ]),
    )
    expect(aiRule?.disallow).toEqual(
      expect.arrayContaining(['/products?*refinementList*', '/products?*sortBy*']),
    )
  })

  it('disallows everything when host is not subgamezone.com', () => {
    vi.stubEnv('NEXT_PUBLIC_SERVER_URL', 'https://staging.example.com')
    const config = robots()
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules]
    expect(rules).toEqual([{ userAgent: '*', disallow: '/' }])
  })

  it('generates llms.txt and llms-full.txt Markdown with pricing, warranty, and FAQ', () => {
    const sampleData: LlmsCatalogData = {
      stats: { orders: 1200, users: 850, products: 45 },
      categories: ['Steam Offline', 'Key Steam'],
      products: [
        {
          id: 1,
          name: 'Black Myth: Wukong',
          slug: 'black-myth-wukong',
          sold: 100,
          minPrice: 49000,
          maxPrice: 99000,
          maxDiscount: 59,
          categories: ['Steam Offline'],
          variants: [
            {
              name: 'Gói Tiêu Chuẩn',
              price: 49000,
              originalPrice: 120000,
              status: 'AVAILABLE',
              discountPercent: 59,
            },
          ],
        },
      ],
      posts: [{ title: 'Hướng dẫn Steam Offline', slug: 'huong-dan-steam-offline' }],
    }

    const summary = buildLlmsSummaryMarkdown(sampleData)
    expect(summary).toContain('# SubGameZone')
    expect(summary).toContain('/llms-full.txt')
    expect(summary).toContain('Black Myth: Wukong')

    const full = buildLlmsFullMarkdown(sampleData)
    expect(full).toContain('Gói Tiêu Chuẩn')
    expect(full).toContain('Còn hàng (Giao tự động 24/7)')
    expect(full).toContain('Chính sách bảo hành')
    expect(full).toContain('Câu hỏi thường gặp')
  })
})
