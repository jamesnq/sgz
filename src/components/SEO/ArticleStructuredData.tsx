import type { Post } from '@/payload-types'
import { getServerSideURL } from '@/utilities/getURL'
import {
  BRAND_LOGO_PNG_PATH,
  CANONICAL_BRAND_NAME,
  normalizeBaseUrl,
  toAbsoluteUrl,
} from '@/utilities/siteEntity'
import React from 'react'

interface ArticleStructuredDataProps {
  post: Post
}

export const ArticleStructuredData: React.FC<ArticleStructuredDataProps> = ({ post }) => {
  if (!post) return null

  const serverUrl = normalizeBaseUrl(getServerSideURL())
  const orgId = `${serverUrl}/#organization`

  const rawMetaImg =
    post.meta?.image && typeof post.meta.image === 'object' && 'url' in post.meta.image
      ? post.meta.image.url
      : ''
  const rawPostImg =
    post.image && typeof post.image === 'object' && 'url' in post.image && post.image.url
      ? post.image.url
      : ''
  const imageUrl = toAbsoluteUrl(rawMetaImg || rawPostImg, serverUrl)

  const url = `${serverUrl}/posts/${post.slug}`

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
    headline: post.title,
    description: post.meta?.description || post.excerpt || post.title,
    image: imageUrl ? [imageUrl] : undefined,
    datePublished: post.publishedAt || post.createdAt,
    dateModified: post.updatedAt,
    inLanguage: 'vi-VN',
    author: {
      '@type': 'Organization',
      '@id': orgId,
      name: CANONICAL_BRAND_NAME,
      url: serverUrl,
    },
    publisher: {
      '@type': 'Organization',
      '@id': orgId,
      name: CANONICAL_BRAND_NAME,
      logo: {
        '@type': 'ImageObject',
        url: `${serverUrl}${BRAND_LOGO_PNG_PATH}`,
        width: 512,
        height: 512,
      },
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
      }}
    />
  )
}
