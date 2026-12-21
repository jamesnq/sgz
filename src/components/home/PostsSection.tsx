'use client'

import React from 'react'
import Link from 'next/link'
import { ChevronRight, Clock } from 'lucide-react'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { Media } from '@/components/Media'
import { Post, PostTag } from '@/payload-types'
import { Routes } from '@/utilities/routes'

export const PostCard = ({ post }: { post: Post }) => {
  const tags = post.tags as PostTag[] | undefined
  const category = tags && tags.length > 0 && typeof tags[0] === 'object' ? tags[0]?.title : null
  const href = post.slug ? Routes.post(post.slug) : '#'

  return (
    <article className="rounded-xl overflow-hidden group hover:border-primary/50 transition-colors flex flex-col h-full bg-card border border-border">
      <Link href={href} className="h-48 overflow-hidden relative shrink-0 block">
        <Media
          resource={post.image}
          alt={post.title}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          size="(max-width: 768px) 100vw, 33vw"
        />
      </Link>
      <div className="p-5 space-y-3 flex flex-col flex-1">
        {category && (
          <div>
            <span className="bg-primary/15 text-primary-text text-[11px] font-semibold px-2 py-0.5 rounded tracking-wide uppercase">
              {category}
            </span>
          </div>
        )}
        <Link href={href} className="flex-1">
          <h3 className="font-bold text-foreground text-lg leading-snug line-clamp-2 group-hover:text-primary-text transition-colors">
            {post.title}
          </h3>
        </Link>
        <div className="pt-1 flex items-center gap-1.5 text-xs text-muted-foreground mt-auto tabular-nums">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          {post.publishedAt
            ? format(new Date(post.publishedAt), 'dd/MM/yyyy', { locale: vi })
            : 'Mới đây'}
        </div>
      </div>
    </article>
  )
}

export const PostsSection = ({ posts }: { posts: Post[] }) => {
  if (!posts || posts.length === 0) return null

  return (
    <section id="posts-section" className="mb-16">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end mb-6 gap-4">
        <div className="flex-1 flex items-center gap-4">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
            Bài viết
          </h2>
          <div className="h-px flex-1 bg-border/60 hidden sm:block"></div>
        </div>
        <Link
          href={Routes.POSTS || '#'}
          className="text-sm text-primary-text font-semibold flex items-center gap-1 hover:underline shrink-0 sm:ml-6"
        >
          Xem tất cả
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {posts.slice(0, 3).map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
    </section>
  )
}
