import { userHasRole } from '@/access/hasRoles'
import { textOnly } from '@/components/RichText/textOnly'
import type { Category, Media, Product, ProductVariant } from '@/payload-types'
import { getInstancePayload } from '@/utilities/getInstancePayload'
import { meiliSearchServer } from '@/utilities/meiliSearchServer'

import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'

export const VIETNAMESE_SEARCH_SYNONYMS: Record<string, string[]> = {
  wukong: ['ngộ không', 'black myth wukong', 'tây du'],
  'ngộ không': ['wukong', 'black myth wukong'],
  mc: ['minecraft'],
  minecraft: ['mc'],
  brawl: ['brawlhalla'],
  brawlhalla: ['brawl', 'mammoth coins'],
  acc: ['tài khoản', 'account'],
  'tài khoản': ['acc', 'account'],
  off: ['offline', 'steam offline'],
  offline: ['off', 'steam offline'],
  key: ['mã kích hoạt', 'cdkey'],
  'mã kích hoạt': ['key'],
  nap: ['nạp', 'topup', 'nạp game'],
  'nạp': ['nap', 'topup'],
  coin: ['xu', 'mammoth coins'],
  gta: ['grand theft auto'],
  elden: ['elden ring'],
  re: ['resident evil'],
  cs: ['counter strike', 'cs2'],
}

export type PublicSearchProduct = {
  id: number
  slug: string | null | undefined
  name: string
  variantNames: string[]
  description: string | null | undefined
  image: Product['image'] | null
  categories: string[]
  categoryGroups: string[]
  sold: number
  minPrice: number
  maxPrice: number
  maxDiscount: number
  status: Product['status']
  meta: Product['meta']
  createdAt: string
}

function extractPublicVariantNames(
  variants: Product['variants'] | undefined,
  variantNamesByProductId?: Map<number, string[]>,
  productId?: number,
): string[] {
  if (productId !== undefined && variantNamesByProductId?.has(productId)) {
    return variantNamesByProductId.get(productId) || []
  }

  if (!Array.isArray(variants)) return []

  const names = new Set<string>()
  for (const variant of variants) {
    if (!variant || typeof variant !== 'object') continue
    const pv = variant as Pick<ProductVariant, 'name' | 'status'>
    if (pv.status === 'PRIVATE') continue
    if (typeof pv.name === 'string' && pv.name.trim().length > 0) {
      names.add(pv.name.trim())
    }
  }
  return Array.from(names)
}

export async function productsToSearch(
  products: Product[],
  options?: { variantNamesByProductId?: Map<number, string[]>; replaceAll?: boolean },
): Promise<PublicSearchProduct[]> {
  const payload = await getInstancePayload()

  const { docs: categoryGroups } = await payload.find({
    collection: 'category-groups',
    limit: 0,
    depth: 0,
    overrideAccess: true,
    req: { transactionID: undefined },
  })

  // Collect unresolved media, category, and public variant IDs to batch-fetch instead of N+1 queries
  const unresolvedMediaIds = new Set<number>()
  const unresolvedCategoryIds = new Set<number>()
  const productIdsNeedingVariants = new Set<number>()
  for (const doc of products) {
    if (!doc || typeof doc === 'number' || doc.status === 'PRIVATE') continue
    if (typeof doc.image === 'number' && !Number.isNaN(doc.image)) {
      unresolvedMediaIds.add(doc.image)
    }
    if (Array.isArray(doc.categories)) {
      for (const cat of doc.categories) {
        if (typeof cat === 'number' && !Number.isNaN(cat)) {
          unresolvedCategoryIds.add(cat)
        }
      }
    }
    const hasPreloadedVariants = options?.variantNamesByProductId?.has(doc.id)
    const hasPopulatedVariantObjects =
      Array.isArray(doc.variants) &&
      doc.variants.length > 0 &&
      doc.variants.every((v) => typeof v === 'object' && v !== null)
    if (!hasPreloadedVariants && !hasPopulatedVariantObjects && typeof doc.id === 'number') {
      productIdsNeedingVariants.add(doc.id)
    }
  }

  const [mediaRes, categoriesRes, fetchedVariantsRes] = await Promise.all([
    unresolvedMediaIds.size > 0
      ? payload
          .find({
            collection: 'media',
            where: { id: { in: Array.from(unresolvedMediaIds) } },
            limit: unresolvedMediaIds.size,
            depth: 0,
            pagination: false,
            overrideAccess: true,
            req: { transactionID: undefined },
          })
          .catch((err) => {
            payload.logger.error({ err, message: 'Failed to batch fetch media for search sync' })
            return { docs: [] as Media[] }
          })
      : Promise.resolve({ docs: [] as Media[] }),
    unresolvedCategoryIds.size > 0
      ? payload
          .find({
            collection: 'categories',
            where: { id: { in: Array.from(unresolvedCategoryIds) } },
            limit: unresolvedCategoryIds.size,
            depth: 0,
            pagination: false,
            overrideAccess: true,
            req: { transactionID: undefined },
          })
          .catch((err) => {
            payload.logger.error({
              err,
              message: 'Failed to batch fetch categories for search sync',
            })
            return { docs: [] as Category[] }
          })
      : Promise.resolve({ docs: [] as Category[] }),
    productIdsNeedingVariants.size > 0
      ? payload
          .find({
            collection: 'product-variants',
            where: {
              product: { in: Array.from(productIdsNeedingVariants) },
              status: { not_equals: 'PRIVATE' },
            },
            limit: 0,
            depth: 0,
            pagination: false,
            overrideAccess: true,
            select: {
              product: true,
              name: true,
              status: true,
            },
            req: { transactionID: undefined },
          })
          .catch((err) => {
            payload.logger.error({
              err,
              message: 'Failed to batch fetch public variant names for search sync',
            })
            return { docs: [] as Array<{ product: number | Product; name: string; status: string }> }
          })
      : Promise.resolve({
          docs: [] as Array<{ product: number | Product; name: string; status: string }>,
        }),
  ])

  const variantNamesByProductId = new Map<number, string[]>(options?.variantNamesByProductId || [])
  for (const pv of (fetchedVariantsRes?.docs || []) as Array<{
    product: number | Product
    name: string
    status: string
  }>) {
    if (!pv || pv.status === 'PRIVATE' || typeof pv.name !== 'string' || !pv.name.trim()) continue
    const pid = typeof pv.product === 'object' && pv.product !== null ? pv.product.id : pv.product
    if (typeof pid !== 'number') continue
    const list = variantNamesByProductId.get(pid) || []
    const trimmed = pv.name.trim()
    if (!list.includes(trimmed)) {
      list.push(trimmed)
    }
    variantNamesByProductId.set(pid, list)
  }

  const mediaMap = new Map<number, Media>()
  for (const media of mediaRes.docs as Media[]) {
    mediaMap.set(media.id, media)
  }

  const categoryMap = new Map<number, Category>()
  for (const category of categoriesRes.docs as Category[]) {
    categoryMap.set(category.id, category)
  }

  const data: PublicSearchProduct[] = []
  for (const doc of products) {
    if (!doc || typeof doc === 'number') continue
    if (doc.status === 'PRIVATE') {
      data.push({
        id: doc.id,
        status: 'PRIVATE',
      } as unknown as PublicSearchProduct)
      continue
    }

    const resolvedImage: Product['image'] | null =
      typeof doc.image === 'number' ? mediaMap.get(doc.image) ?? null : doc.image ?? null

    const rawCategories = Array.isArray(doc.categories) ? doc.categories : []
    const categoryIds = rawCategories
      .map((c) => (typeof c === 'object' && c !== null ? c.id : c))
      .filter((id): id is number => typeof id === 'number' && !Number.isNaN(id))

    const categoryTitles = rawCategories
      .map((c) => (typeof c === 'object' && c !== null ? c.title : categoryMap.get(c)?.title))
      .filter((title): title is string => typeof title === 'string' && title.trim().length > 0)

    const matchedGroups = categoryGroups.filter((g) =>
      (g.categories || []).some((gc) =>
        categoryIds.includes(typeof gc === 'object' && gc !== null ? gc.id : gc),
      ),
    )

    // Strictly whitelist public fields only — NEVER index variants, fixedStock, or internal notes
    const sanitizedProduct: PublicSearchProduct = {
      id: doc.id,
      slug: doc.slug,
      name: doc.name,
      variantNames: extractPublicVariantNames(
        doc.variants,
        variantNamesByProductId,
        doc.id,
      ),
      description: doc.description ? textOnly(doc.description) : '',
      image: resolvedImage,
      categories: categoryTitles,
      categoryGroups: matchedGroups.map((g) => g.slug).filter(Boolean) as string[],
      sold: doc.sold ?? 0,
      minPrice: doc.minPrice ?? 0,
      maxPrice: doc.maxPrice ?? 0,
      maxDiscount: doc.maxDiscount ?? 0,
      status: doc.status,
      meta: doc.meta,
      createdAt: doc.createdAt,
    }

    data.push(sanitizedProduct)
  }

  const updateProducts = data.filter((product) => product.status !== 'PRIVATE')
  const deleteProducts = data.filter((product) => product.status === 'PRIVATE')
  const index = meiliSearchServer.index('products')

  try {
    if (updateProducts.length > 0) {
      // addDocuments replaces full objects by primary key so no stale/removed fields persist
      if (options?.replaceAll && typeof index.addDocuments === 'function') {
        await index.addDocuments(updateProducts).catch((error) => {
          payload.logger.error({ msg: 'Meilisearch addDocuments failed', error })
        })
      } else {
        await index.updateDocuments(updateProducts).catch((error) => {
          payload.logger.error({ msg: 'Meilisearch updateDocuments failed', error })
        })
      }
    }
  } catch (error) {
    payload.logger.error({ msg: 'Failed to run updateProducts in Meilisearch', error })
  }

  try {
    if (deleteProducts.length > 0) {
      await index.deleteDocuments(deleteProducts.map((p) => p.id)).catch((error) => {
        payload.logger.error({ msg: 'Meilisearch deleteDocuments failed', error })
      })
    }
  } catch (error) {
    payload.logger.error({ msg: 'Failed to run deleteProducts in Meilisearch', error })
  }

  return data
}

export async function POST(): Promise<Response> {
  const payload = await getPayload({ config })
  const requestHeaders = await headers()

  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user || !userHasRole(user, ['admin'])) {
    return new Response('Action forbidden.', { status: 403 })
  }

  try {
    const [productsData, variantsData] = await Promise.all([
      payload.find({
        collection: 'products',
        limit: 0,
        where: {
          status: {
            not_equals: 'PRIVATE',
          },
        },
        pagination: false,
        overrideAccess: true,
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          image: true,
          categories: true,
          sold: true,
          minPrice: true,
          maxPrice: true,
          maxDiscount: true,
          status: true,
          meta: true,
          createdAt: true,
        },
      }),
      // Fetch ONLY public variant names (never load fixedStock, note, or metadata)
      payload.find({
        collection: 'product-variants',
        limit: 0,
        pagination: false,
        depth: 0,
        overrideAccess: true,
        where: {
          status: {
            not_equals: 'PRIVATE',
          },
        },
        select: {
          product: true,
          name: true,
          status: true,
        },
      }),
    ])

    const variantNamesByProductId = new Map<number, string[]>()
    for (const pv of variantsData.docs as Array<{
      product: number | Product
      name: string
      status: string
    }>) {
      if (pv.status === 'PRIVATE') continue
      const productId = typeof pv.product === 'object' && pv.product !== null ? pv.product.id : pv.product
      if (typeof productId !== 'number' || !pv.name?.trim()) continue
      const list = variantNamesByProductId.get(productId) || []
      const trimmed = pv.name.trim()
      if (!list.includes(trimmed)) {
        list.push(trimmed)
      }
      variantNamesByProductId.set(productId, list)
    }

    const diagnosticUrl = `${process.env.NEXT_PUBLIC_MEILI_HOST}/health`
    try {
      const diagRes = await fetch(diagnosticUrl, { method: 'GET' })
      const textResponse = await diagRes.text()
      if (!textResponse.startsWith('{')) {
        payload.logger.error({
          msg: 'Diagnostic fetch to Meilisearch failed JSON validation',
          url: diagnosticUrl,
          status: diagRes.status,
          responseText: textResponse.slice(0, 100),
        })
        return new Response(
          `Meilisearch connection error: Received non-JSON response from ${diagnosticUrl}. Content: ${textResponse.slice(0, 50)}`,
          { status: 502 },
        )
      }
    } catch (fetchErr: any) {
      payload.logger.error({
        msg: 'Diagnostic fetch to Meilisearch failed entirely',
        url: diagnosticUrl,
        err: fetchErr,
      })
      return new Response(
        `Meilisearch connection error: Unable to reach ${diagnosticUrl} (${fetchErr.message})`,
        { status: 502 },
      )
    }

    const index = meiliSearchServer.index('products')

    await Promise.all([
      index.updateFilterableAttributes([
        'categories',
        'categoryGroups',
        'minPrice',
        'maxPrice',
        'maxDiscount',
        'status',
      ]),
      index.updateSortableAttributes([
        'minPrice',
        'maxPrice',
        'maxDiscount',
        'sold',
        'status',
        'createdAt',
        'name',
      ] as (keyof Product)[]),
      index.updateSearchableAttributes(['name', 'variantNames', 'description', 'categories']),
      index.updateSynonyms(VIETNAMESE_SEARCH_SYNONYMS),
      index.updateSettings({ pagination: { maxTotalHits: 200000 } }),
    ])

    // Zero-downtime sync: replace public documents first, then delete stale IDs
    await productsToSearch(productsData.docs, { variantNamesByProductId, replaceAll: true })

    const activeIds = new Set(productsData.docs.map((p) => Number(p.id)))
    try {
      const existing = await index.getDocuments<{ id: number }>({
        fields: ['id'],
        limit: 10000,
      })
      const staleIds = existing.results
        .map((doc) => Number(doc.id))
        .filter((id) => Number.isFinite(id) && !activeIds.has(id))
      if (staleIds.length > 0) {
        await index.deleteDocuments(staleIds)
      }
    } catch (cleanupErr) {
      payload.logger.error({
        err: cleanupErr,
        message: 'Failed to clean up stale MeiliSearch product IDs',
      })
    }

    return Response.json({ success: true, synced: productsData.docs.length })
  } catch (e: any) {
    payload.logger.error({
      err: e,
      message: 'Error sync search data',
      meiliHost: process.env.NEXT_PUBLIC_MEILI_HOST,
      meiliKeyHash: (process.env.MEILI_MASTER_KEY || '').substring(0, 4) + '...',
    })
    return new Response('Error seeding data. ' + (e?.message || ''), { status: 500 })
  }
}
