'use client'

import { Media } from '@/components/Media'
import { FilterTooltip } from '@/components/ui/filter-tooltip'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from '@/utilities/ui'
import { Post, PostTag } from '@/payload-types'
import { Routes } from '@/utilities/routes'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Clock, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'

const POSTS_PER_PAGE = 12

interface PostsPageClientProps {
  posts: Post[]
  tags: PostTag[]
}

const PostCard = ({ post }: { post: Post }) => {
  const tags = post.tags as PostTag[] | undefined

  return (
    <article className="rounded-xl overflow-hidden group hover:border-primary/50 transition-colors flex flex-col h-full bg-card border border-border">
      <div className="h-48 overflow-hidden relative shrink-0">
        <Media
          resource={post.image}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
        />
      </div>
      <div className="p-6 space-y-4 flex flex-col flex-1">
        <div className="flex flex-wrap gap-1.5">
          {tags && tags.length > 0 && tags.map((tag: any) => (
            <span key={tag.id || tag} className="bg-primary/15 border border-primary/25 text-primary-text text-[10px] font-bold px-2 py-0.5 rounded tracking-widest uppercase">
              {tag.title || tag}
            </span>
          ))}
        </div>
        <Link href={post.slug ? Routes.post(post.slug) : '#'} className="flex-1">
          <h3 className="font-bold text-foreground text-xl leading-snug line-clamp-2 group-hover:text-primary-text transition-colors">
            {post.title}
          </h3>
        </Link>
        {post.excerpt && (
          <p className="text-muted-foreground text-sm line-clamp-2 mt-2 font-medium">{post.excerpt}</p>
        )}
        <div className="pt-2 flex items-center gap-2 text-xs text-muted-foreground mt-auto tabular-nums">
          <Clock className="w-4 h-4" />
          {post.publishedAt
            ? format(new Date(post.publishedAt), 'dd/MM/yyyy', { locale: vi })
            : 'Mới đây'}
        </div>
      </div>
    </article>
  )
}

function Sidebar({
  tags,
  appliedTags,
  toggleTag,
  clearFilter,
  tagCounts,
}: {
  tags: PostTag[]
  appliedTags: number[]
  toggleTag: (tagId: number) => void
  clearFilter: () => void
  tagCounts: Record<number, number>
}) {
  return (
    <div className="hidden lg:block w-64 shrink-0">
      <div className="sticky top-24 pt-2">
        <div className="rounded-2xl bg-card border border-border p-6 shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-foreground">Chủ đề</h2>
              {appliedTags.length > 0 && (
                <button
                  onClick={clearFilter}
                  className="text-xs text-muted-foreground hover:text-primary-text flex items-center transition-colors"
                >
                  <X className="h-3 w-3 mr-1" />
                  Xóa bộ lọc
                </button>
              )}
            </div>

            <TooltipProvider delayDuration={300}>
              <div className="flex flex-wrap gap-2">
                {tags.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic">Chưa có chủ đề nào.</p>
                ) : (
                  tags.map((tag) => {
                    const isSelected = appliedTags.includes(tag.id)
                    const count = tagCounts[tag.id] || 0
                    return (
                      <div key={tag.id} className="max-w-full transition-all duration-150">
                        <FilterTooltip label={tag.title}>
                          {(textRef) => (
                            <button
                              onClick={() => toggleTag(tag.id)}
                              className={cn(
                                'max-w-full px-3 py-1.5 rounded-lg text-sm font-bold transition-colors border flex items-center',
                                isSelected
                                  ? 'bg-primary text-primary-foreground border-primary'
                                  : 'bg-transparent text-muted-foreground border-border hover:border-primary/60 hover:text-foreground',
                              )}
                            >
                              <span ref={textRef} className="truncate block max-w-[150px]">{tag.title}</span>
                              <span className={cn(
                                'text-xs ml-1.5 shrink-0 tabular-nums',
                                isSelected ? 'text-primary-foreground/90' : 'text-muted-foreground'
                              )}>
                                ({count})
                              </span>
                            </button>
                          )}
                        </FilterTooltip>
                      </div>
                    )
                  })
                )}
              </div>
            </TooltipProvider>
          </div>
      </div>
    </div>
  )
}

export default function PostsPageClient({ posts, tags }: PostsPageClientProps) {
  const [appliedTags, setAppliedTags] = useState<number[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState('newest')
  const [currentPage, setCurrentPage] = useState(1)

  // Calculate counts for each tag
  const tagCounts = useMemo(() => {
    const counts: Record<number, number> = {}
    posts.forEach((post) => {
      const postTags = post.tags as PostTag[] | undefined
      if (postTags) {
        postTags.forEach((tag) => {
          if (tag && typeof tag === 'object') {
            counts[tag.id] = (counts[tag.id] || 0) + 1
          }
        })
      }
    })
    return counts
  }, [posts])

  // Filter and sort posts
  const filteredPosts = useMemo(() => {
    let result = posts

    // Filter by tags
    if (appliedTags.length > 0) {
      result = result.filter((post) => {
        const postTags = post.tags as PostTag[] | undefined
        if (!postTags) return false
        return appliedTags.some((tagId) => postTags.some((tag) => tag.id === tagId))
      })
    }

    // Filter by search query
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase()
      result = result.filter((post) => post.title.toLowerCase().includes(q))
    }

    // Sort by date
    result = [...result].sort((a, b) => {
      const dateA = new Date(a.publishedAt || a.createdAt).getTime()
      const dateB = new Date(b.publishedAt || b.createdAt).getTime()
      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB
    })

    return result
  }, [posts, appliedTags, searchQuery, sortOrder])

  // Calculate pagination
  const totalPages = Math.ceil(filteredPosts.length / POSTS_PER_PAGE)
  const paginatedPosts = useMemo(() => {
    const startIndex = (currentPage - 1) * POSTS_PER_PAGE
    return filteredPosts.slice(startIndex, startIndex + POSTS_PER_PAGE)
  }, [filteredPosts, currentPage])

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [appliedTags, searchQuery, sortOrder])

  const toggleTag = (tagId: number) => {
    setAppliedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId],
    )
  }

  const clearFilter = () => {
    setAppliedTags([])
  }

  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="mb-16">
      <div className="w-full px-6 lg:px-12 max-w-[1440px] mx-auto py-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6">
          <div className="space-y-2">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">Bài viết</h1>
            <p className="text-sm text-muted-foreground">Hướng dẫn kích hoạt key Steam, cài game Offline và tin ưu đãi.</p>
          </div>

          {/* Search and Sort */}
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
            <div className="relative w-full sm:w-64">
              <input
                type="text"
                aria-label="Tìm kiếm bài viết"
                placeholder="Tìm kiếm bài viết..."
                className="w-full h-11 bg-card border border-border rounded-xl px-4 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary transition-colors"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="w-full sm:w-48 relative">
              <select
                aria-label="Sắp xếp bài viết"
                className="w-full h-11 bg-card border border-border rounded-xl px-4 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:border-primary transition-colors appearance-none cursor-pointer"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              >
                <option value="newest">Ngày đăng: Mới nhất</option>
                <option value="oldest">Ngày đăng: Cũ nhất</option>
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M2.5 4.5L6 8L9.5 4.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:gap-12 mt-4 mb-[120px] lg:mb-0">
          <Sidebar
            tags={tags}
            appliedTags={appliedTags}
            toggleTag={toggleTag}
            clearFilter={clearFilter}
            tagCounts={tagCounts}
          />

          <div className="flex-1 flex flex-col gap-2">
            {/* Mobile Tag Filter */}
            {tags.length > 0 && (
              <TooltipProvider delayDuration={300}>
                <div className="lg:hidden mb-6 flex flex-wrap gap-2">
                  {tags.map((tag) => {
                    const isSelected = appliedTags.includes(tag.id)
                    const count = tagCounts[tag.id] || 0
                    return (
                      <div key={`mobile-${tag.id}`} className="transition-all duration-150">
                        <FilterTooltip label={tag.title}>
                          {(textRef) => (
                            <button
                              onClick={() => toggleTag(tag.id)}
                              className={cn(
                                'max-w-full px-3 py-1.5 rounded-lg text-sm font-bold transition-colors border flex items-center',
                                isSelected
                                  ? 'bg-primary text-primary-foreground border-primary'
                                  : 'bg-transparent text-muted-foreground border-border hover:border-primary/60 hover:text-foreground',
                              )}
                            >
                              <span ref={textRef} className="truncate block max-w-[150px]">{tag.title}</span>
                              <span className={cn(
                                'text-xs ml-1.5 shrink-0 tabular-nums',
                                isSelected ? 'text-primary-foreground/90' : 'text-muted-foreground'
                              )}>
                                ({count})
                              </span>
                            </button>
                          )}
                        </FilterTooltip>
                      </div>
                    )
                  })}
                </div>
              </TooltipProvider>
            )}

            {/* Posts Grid */}
            {paginatedPosts.length > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {paginatedPosts.map((post) => (
                    <PostCard key={post.id} post={post} />
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-12 mb-8">
                    <button
                      onClick={() => goToPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      aria-label="Trang trước"
                      className="w-10 h-10 flex items-center justify-center rounded-xl border border-border bg-card text-foreground hover:border-primary hover:text-primary-text transition-colors disabled:opacity-50 disabled:pointer-events-none"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>

                    <div className="flex gap-1">
                      {(() => {
                        const pages: (number | string)[] = []

                        if (totalPages <= 7) {
                          for (let i = 1; i <= totalPages; i++) pages.push(i)
                        } else {
                          pages.push(1)
                          if (currentPage > 3) pages.push('...')
                          const start = Math.max(2, currentPage - 1)
                          const end = Math.min(totalPages - 1, currentPage + 1)
                          for (let i = start; i <= end; i++) {
                            if (!pages.includes(i)) pages.push(i)
                          }
                          if (currentPage < totalPages - 2) pages.push('...')
                          if (!pages.includes(totalPages)) pages.push(totalPages)
                        }

                        return pages.map((page, idx) =>
                          page === '...' ? (
                            <span
                              key={`ellipsis-${idx}`}
                              className="px-2 text-sgz-textMuted flex items-center"
                            >
                              ...
                            </span>
                          ) : (
                            <button
                              key={page}
                              onClick={() => goToPage(page as number)}
                              className={cn(
                                'w-10 h-10 font-bold rounded-xl transition-colors border',
                                currentPage === page
                                  ? 'bg-primary text-primary-foreground border-primary'
                                  : 'bg-card text-foreground border-border hover:border-primary hover:text-primary-text',
                              )}
                            >
                              {page}
                            </button>
                          ),
                        )
                      })()}
                    </div>

                    <button
                      onClick={() => goToPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      aria-label="Trang sau"
                      className="w-10 h-10 flex items-center justify-center rounded-xl border border-border bg-card text-foreground hover:border-primary hover:text-primary-text transition-colors disabled:opacity-50 disabled:pointer-events-none"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-20 bg-card rounded-2xl border border-border">
                <p className="text-muted-foreground font-medium">
                  {appliedTags.length > 0
                    ? 'Không có bài viết nào với các chủ đề này.'
                    : 'Chưa có bài viết nào.'}
                </p>
                {appliedTags.length > 0 && (
                  <button
                    onClick={clearFilter}
                    className="mt-6 text-sgz-primary font-bold hover:underline"
                  >
                    Xem tất cả bài viết
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
