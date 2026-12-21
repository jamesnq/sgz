import { Post, PostTag } from '@/payload-types'
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import PostsPageClient from './page.client'

export const dynamic = 'force-dynamic'

import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { getServerSideURL } from '@/utilities/getURL'
import { CANONICAL_BRAND_NAME, normalizeBaseUrl } from '@/utilities/siteEntity'

const serverUrl = normalizeBaseUrl(getServerSideURL())

export const metadata = {
  title: 'Bài viết & Hướng dẫn',
  description: `Tin tức, kinh nghiệm và hướng dẫn mua game bản quyền mới nhất từ ${CANONICAL_BRAND_NAME}.`,
  alternates: {
    canonical: `${serverUrl}/posts`,
  },
  ...mergeOpenGraph({
    title: `Bài viết & Hướng dẫn | ${CANONICAL_BRAND_NAME}`,
    description: `Tin tức, kinh nghiệm và hướng dẫn mua game bản quyền mới nhất từ ${CANONICAL_BRAND_NAME}.`,
    url: `${serverUrl}/posts`,
  }),
}

const getPosts = unstable_cache(
  async () => {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'posts',
      depth: 1,
      limit: 100,
      overrideAccess: true,
      where: {
        _status: { equals: 'published' },
      },
      sort: '-publishedAt',
    })
    return docs as Post[]
  },
  ['posts-list'],
  { tags: ['posts-list'], revalidate: 300 }
)

const getTags = unstable_cache(
  async () => {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'post-tags',
      limit: 50,
      overrideAccess: true,
      sort: 'title',
    })
    return docs as PostTag[]
  },
  ['post-tags-list'],
  { tags: ['post-tags-list'], revalidate: 300 }
)

export default async function PostsPage() {
  const [posts, tags] = await Promise.all([getPosts(), getTags()])

  return <PostsPageClient posts={posts} tags={tags} />
}
