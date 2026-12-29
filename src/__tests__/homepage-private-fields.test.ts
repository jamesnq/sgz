import { beforeEach, describe, expect, it, vi } from 'vitest'

const SECRET = 'SECRET-STEAM-LOGIN'
const find = vi.fn()

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({ find, count: async () => ({ totalDocs: 1 }) }) }))
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }))
vi.mock('@/utilities/generateMeta', () => ({ defaultMetadata: () => ({}) }))
vi.mock('@/components/SEO/WebSiteSchema', () => ({ WebSiteSchema: () => null }))
vi.mock('@/app/(frontend)/home-page.client', () => ({ default: () => null }))

// What Payload returns with overrideAccess and no select: every private field included
const fullProduct = {
  id: 1,
  slug: 'game',
  name: 'Game',
  image: { id: 9, url: '/a.webp' },
  minPrice: 100,
  maxDiscount: 10,
  sold: 5,
  note: SECRET,
  relatedProducts: [{ id: 2, note: SECRET }],
  variants: [{ id: 3, status: 'AVAILABLE', fixedStock: { root: { text: SECRET } }, defaultSupplier: 7 }],
}

describe('homepage never sends private product data to the browser', () => {
  beforeEach(() => {
    find.mockReset()
    find.mockImplementation(async ({ collection }: { collection: string }) => {
      if (collection === 'category-groups')
        return {
          docs: [{ id: 1, title: 'Hot', note: SECRET, categories: [{ id: 4, title: 'Steam', note: SECRET }] }],
        }
      if (collection === 'products') return { docs: [fullProduct] }
      return { docs: [] }
    })
  })

  it('keeps card data and drops everything else, even if the query returns full documents', async () => {
    const { default: Home } = await import('@/app/(frontend)/page')
    const html = JSON.stringify(await Home())

    expect(html).toContain('"slug":"game"')
    expect(html).toContain('Steam')
    expect(html).not.toContain(SECRET)
    for (const key of ['fixedStock', 'defaultSupplier', 'relatedProducts', 'variants', '"note"'])
      expect(html).not.toContain(key)
  })

  it('asks the database only for card fields', async () => {
    const { default: Home } = await import('@/app/(frontend)/page')
    await Home()

    const queries = find.mock.calls.map(([q]) => q).filter((q) => q.collection === 'products')
    expect(queries).toHaveLength(2)
    for (const q of queries)
      expect(Object.keys(q.select).sort()).toEqual(
        ['image', 'maxDiscount', 'minPrice', 'name', 'slug', 'sold'].sort(),
      )
  })
})
