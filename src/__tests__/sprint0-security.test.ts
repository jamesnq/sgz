import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getInstancePayload: vi.fn(),
  updateDocuments: vi.fn(),
  deleteDocuments: vi.fn(),
  findCategoryGroups: vi.fn(),
}))

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: vi.fn() }))
vi.mock('@/utilities/getInstancePayload', () => ({
  getInstancePayload: mocks.getInstancePayload,
}))
vi.mock('@/utilities/meiliSearchServer', () => ({
  meiliSearchServer: {
    index: () => ({
      updateDocuments: mocks.updateDocuments,
      deleteDocuments: mocks.deleteDocuments,
    }),
  },
}))
vi.mock('@/config', () => ({
  config: {
    NEXT_PUBLIC_SITE_NAME: 'SubGameZone',
  },
}))
vi.mock('@/services/novu.service', () => ({
  discordWebhook: vi.fn(),
}))

import { productsToSearch } from '@/app/(frontend)/next/sync-search/route'

describe('Sprint 0 security hardening', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.findCategoryGroups.mockResolvedValue({ docs: [] })
    mocks.updateDocuments.mockResolvedValue({})
    mocks.deleteDocuments.mockResolvedValue({})
    mocks.getInstancePayload.mockResolvedValue({
      find: mocks.findCategoryGroups,
      findByID: vi.fn(),
      logger: { error: vi.fn() },
    })
  })

  it('C-1: strips variants, fixedStock, and internal notes before indexing to MeiliSearch', async () => {
    const productWithSecrets = {
      id: 99,
      slug: 'elden-ring-steam',
      name: 'Elden Ring Steam',
      description: null,
      image: { id: 1, url: '/media/elden.webp' },
      categories: [{ id: 2, title: 'Steam Offline' }],
      sold: 15,
      minPrice: 49000,
      maxPrice: 99000,
      maxDiscount: 50,
      status: 'PUBLIC',
      meta: { title: 'Elden Ring' },
      createdAt: '2026-12-21T00:00:00.000Z',
      note: 'INTERNAL-SUPPLIER-SECRET',
      variants: [
        {
          id: 10,
          name: 'Private Variant',
          status: 'PRIVATE',
          fixedStock: { root: { children: [{ text: 'SECRET-GAME-KEY-123' }] } },
        },
      ],
    }

    await productsToSearch([productWithSecrets as any])

    expect(mocks.updateDocuments).toHaveBeenCalledTimes(1)
    const indexedDocs = mocks.updateDocuments.mock.calls[0]?.[0] as Record<string, unknown>[]
    expect(indexedDocs).toHaveLength(1)
    expect(indexedDocs[0]).not.toHaveProperty('variants')
    expect(indexedDocs[0]).not.toHaveProperty('note')
    expect(indexedDocs[0]).not.toHaveProperty('fixedStock')
    expect(JSON.stringify(indexedDocs[0])).not.toContain('SECRET-GAME-KEY-123')
    expect(JSON.stringify(indexedDocs[0])).not.toContain('INTERNAL-SUPPLIER-SECRET')
    expect(indexedDocs[0]).toMatchObject({
      id: 99,
      slug: 'elden-ring-steam',
      name: 'Elden Ring Steam',
      categories: ['Steam Offline'],
      minPrice: 49000,
    })
  })

  it('C-1: removes PRIVATE products from MeiliSearch instead of indexing them', async () => {
    await productsToSearch([
      {
        id: 101,
        slug: 'secret-product',
        name: 'Secret',
        status: 'PRIVATE',
        note: 'DO-NOT-LEAK',
      } as any,
    ])

    expect(mocks.updateDocuments).not.toHaveBeenCalled()
    expect(mocks.deleteDocuments).toHaveBeenCalledWith([101])
  })
})
