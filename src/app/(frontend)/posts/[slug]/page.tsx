import { Media } from '@/components/Media'
import RichText from '@/components/RichText'
import { config } from '@/config'
import { PostTag } from '@/payload-types'
import configPromise from '@payload-config'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { ArrowLeft, Clock } from 'lucide-react'
import type { Metadata } from 'next'
import { unstable_cache } from 'next/cache'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import { ArticleStructuredData } from '@/components/SEO/ArticleStructuredData'
import { BreadcrumbStructuredData } from '@/components/SEO/BreadcrumbStructuredData'
import { TableOfContents } from '@/components/TableOfContents'
import { getServerSideURL } from '@/utilities/getURL'
import { Routes } from '@/utilities/routes'
import {
  CANONICAL_BRAND_NAME,
  normalizeBaseUrl,
  stripBrandSuffix,
  toAbsoluteUrl,
} from '@/utilities/siteEntity'

type Args = {
  params: Promise<{
    slug: string
  }>
}

const getPost = async (slug: string) => {
  const getCachedPost = unstable_cache(
    async () => {
      const payload = await getPayload({ config: configPromise })
      const { docs } = await payload.find({
        collection: 'posts',
        depth: 1,
        limit: 1,
        overrideAccess: true,
        where: {
          slug: { equals: slug },
          _status: { equals: 'published' },
        },
      })
      return docs[0] || null
    },
    [`post-${slug}`],
    { tags: [`post-${slug}`, 'posts-list'], revalidate: 60 },
  )
  return getCachedPost()
}

const getRelatedPosts = async (currentPostId: string | number, tagIds: number[]) => {
  const getCachedRelated = unstable_cache(
    async () => {
      const payload = await getPayload({ config: configPromise })
      const { docs } = await payload.find({
        collection: 'posts',
        depth: 1,
        limit: 20, // Load more to sort by relevance in memory
        overrideAccess: true,
        where: {
          and: [
            {
              id: { not_equals: currentPostId },
            },
            ...(tagIds.length > 0
              ? [
                  {
                    tags: { in: tagIds },
                  },
                ]
              : []),
            {
              _status: { equals: 'published' },
            },
          ],
        },
        sort: '-publishedAt',
      })

      // Sort by the number of matching tags (relevance level), then by date
      const sortedDocs = [...docs].sort((a: any, b: any) => {
        const tagsA = (a.tags || []).map((t: any) => (typeof t === 'number' ? t : t.id))
        const tagsB = (b.tags || []).map((t: any) => (typeof t === 'number' ? t : t.id))

        const matchA = tagsA.filter((id: number) => tagIds.includes(id)).length
        const matchB = tagsB.filter((id: number) => tagIds.includes(id)).length

        if (matchA !== matchB) {
          return matchB - matchA // Descending: Higher exact matches first
        }

        // If same relevance, use publishedAt
        const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0
        const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0
        return dateB - dateA
      })

      return sortedDocs.slice(0, 4)
    },
    [`related-posts-${currentPostId}`],
    { tags: ['posts-list'], revalidate: 60 },
  )
  return getCachedRelated()
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const post = await getPost(slug)

  if (!post) {
    return {
      title: 'Bài viết không tồn tại',
      robots: { index: false, follow: false },
    }
  }

  const serverUrl = normalizeBaseUrl(getServerSideURL())
  const url = `${serverUrl}/posts/${post.slug}`

  // Prefer post.meta fields and safely resolve absolute/S3 URLs
  const metaImage =
    post.meta?.image && typeof post.meta.image === 'object' && 'url' in post.meta.image
      ? post.meta.image
      : null
  const mainImage =
    post.image && typeof post.image === 'object' && 'url' in post.image ? post.image : null
  const selectedImage = metaImage || mainImage
  const rawOgUrl = selectedImage?.sizes?.og?.url || selectedImage?.url || ''
  const imageUrl = toAbsoluteUrl(rawOgUrl, serverUrl)

  const title = stripBrandSuffix(post.meta?.title || post.title)
  const description = post.meta?.description || post.excerpt || undefined
  const ogTitle = `${title} | ${CANONICAL_BRAND_NAME}`

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: 'article',
      title: ogTitle,
      description,
      url,
      siteName: CANONICAL_BRAND_NAME,
      ...(imageUrl ? { images: [{ url: imageUrl }] } : {}),
      ...(post.publishedAt ? { publishedTime: post.publishedAt } : {}),
      ...(post.updatedAt ? { modifiedTime: post.updatedAt } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: description || '',
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  }
}


export default async function PostDetailPage({ params }: Args) {
  const { slug } = await params
  const post = await getPost(slug)

  if (!post) {
    notFound()
  }

  const tags = post.tags as PostTag[] | undefined
  // For Payload, tags could be an array of numbers (if IDs) or objects.
  const tagIds = tags?.map((t: any) => typeof t === 'number' ? t : t.id) || []
  const relatedPosts = await getRelatedPosts(post.id, tagIds)

  return (
    <>
      <ArticleStructuredData post={post} />
      <BreadcrumbStructuredData
        items={[
          { name: 'Trang chủ', item: '/' },
          { name: 'Bài viết', item: '/posts' },
          { name: post.title, item: `/posts/${post.slug}` },
        ]}
      />
      <div className="min-h-[calc(100vh-10rem)] bg-transparent text-white pt-8 mb-20 lg:mb-[120px]">
        <div className="w-full px-6 lg:px-12 mx-auto max-w-[1440px]">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 relative items-start">
          
          {/* Main Content Area (Left Column) */}
          <div className="flex-1 w-full flex flex-col gap-8 lg:gap-12">
            {/* Main Article */}
            <article className="w-full bg-card border border-border rounded-2xl p-5 sm:p-6 lg:p-8 shadow-2xl relative overflow-hidden">
            
            {/* subtle background glow */}
            <div className="absolute top-0 right-0 -mr-32 -mt-32 w-96 h-96 bg-sgz-primary/[0.03] rounded-full blur-[100px] pointer-events-none" />

            {/* Back link */}
            <div className="mb-7 relative z-10 flex items-center justify-between">
              <Link
                href="/posts"
                className="inline-flex items-center gap-2 text-muted-foreground hover:text-sgz-primary transition-colors font-medium border border-border bg-secondary hover:border-sgz-primary/50 px-4 py-2 rounded-xl"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="text-sm">Quay lại danh sách</span>
              </Link>
            </div>

            {/* Header */}
            <header className="mb-8 relative z-10">
              {/* Tags */}
              {tags && tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-5">
                  {tags.map((tag: any) => (
                    <span
                      key={tag.id || tag}
                      className="bg-sgz-primary/10 border border-sgz-primary/20 text-sgz-primary text-xs font-bold px-3 py-1.5 rounded-lg tracking-wider uppercase"
                    >
                      {tag.title || tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Title */}
              <h1 className="text-3xl lg:text-4xl font-bold mb-5 text-white leading-[1.18] font-headline max-w-[860px]">{post.title}</h1>

              {/* Meta */}
              {post.publishedAt && (
                <div className="flex items-center gap-3 text-sm text-muted-foreground font-medium border-t border-border pt-5 mt-5">
                  <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center border border-border">
                    <span className="text-sgz-primary font-bold text-xs">{config.NEXT_PUBLIC_SITE_NAME?.charAt(0) || 'S'}</span>
                  </div>
                  <div>
                    <div className="text-white">Đăng bởi {config.NEXT_PUBLIC_SITE_NAME}</div>
                    <div>{format(new Date(post.publishedAt), "EEEE, dd MMMM yyyy 'lúc' HH:mm", { locale: vi })}</div>
                  </div>
                </div>
              )}
            </header>

            {/* Featured Image */}
            <div className="relative aspect-[16/9] rounded-xl overflow-hidden mb-8 shadow-lg ring-1 ring-white/10 group z-10">
              <Media
                resource={post.image}
                className="w-full h-full"
                imgClassName="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
            </div>

            <div className="relative z-10">
              {/* Excerpt */}
              {post.excerpt && (
                <div className="mb-8 max-w-[820px]">
                  <p className="text-lg text-muted-foreground italic font-medium leading-relaxed border-l-4 border-sgz-primary pl-5 py-2 bg-sgz-primary/5 rounded-r-2xl">
                    {post.excerpt}
                  </p>
                </div>
              )}

              {/* Content */}
              <div className="prose prose-lg max-w-none dark:prose-invert prose-headings:text-white prose-headings:font-bold prose-h2:text-2xl lg:prose-h2:text-[28px] prose-h3:text-xl lg:prose-h3:text-2xl prose-p:text-muted-foreground prose-p:leading-relaxed prose-a:text-sgz-primary prose-a:no-underline hover:prose-a:underline prose-strong:text-white prose-ul:text-muted-foreground prose-ol:text-muted-foreground marker:text-sgz-primary prose-blockquote:border-sgz-primary prose-blockquote:text-muted-foreground prose-blockquote:bg-secondary prose-blockquote:px-5 prose-blockquote:py-2 prose-blockquote:rounded-r-2xl prose-blockquote:not-italic prose-img:rounded-xl prose-img:border prose-img:border-border w-full">
                <RichText data={post.content} />
              </div>
            </div>
          </article>

          </div>

          {/* Sidebar (Right Column) */}
          <aside className="w-full lg:w-[360px] lg:shrink-0 lg:sticky lg:top-24 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2 -mr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-secondary [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-secondary/80 transition-all">
            <div className="flex flex-col gap-6 pb-12">
              {post.content && <TableOfContents data={post.content} />}
            </div>
          </aside>

        </div>

        {/* Related Posts - Full Width (outside the 2-column layout) */}
        {relatedPosts.length > 0 && (
          <section className="mt-12">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                <span className="w-1.5 h-6 bg-sgz-primary rounded-full"></span>
                Bài viết liên quan
              </h2>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {relatedPosts.map((rp) => {
                const rpTags = rp.tags as PostTag[] | undefined
                const rpCategory = rpTags && rpTags.length > 0 && typeof rpTags[0] === 'object' ? rpTags[0]?.title : null
                return (
                  <Link
                    key={rp.id}
                    href={rp.slug ? Routes.post(rp.slug) : '#'}
                    className="group cursor-pointer flex flex-col h-full bg-card border border-border rounded-xl p-2 hover:bg-secondary/50 transition-colors"
                  >
                    <div className="relative aspect-video rounded-xl overflow-hidden mb-3 bg-secondary shrink-0">
                      <Media
                        resource={rp.image}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                      {rpCategory && (
                        <div className="absolute top-2 left-2 bg-sgz-primary/90 text-white font-bold px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider">
                          {rpCategory}
                        </div>
                      )}
                    </div>
                    <h3 className="font-bold text-white text-sm line-clamp-2 hover:text-sgz-primary transition-colors mb-1">
                      {rp.title}
                    </h3>
                    <div className="text-[10px] text-muted-foreground mt-auto pt-1 flex items-center gap-1.5 font-medium">
                      <Clock className="w-3 h-3" />
                      {rp.publishedAt
                        ? format(new Date(rp.publishedAt), 'dd/MM/yyyy', { locale: vi })
                        : 'Mới đây'}
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )}

      </div>
    </div>
    </>
  )
}
