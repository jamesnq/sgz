'use client'

import React, { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

import { config } from '@/config'
import { Button } from '@/components/ui/button'
import { Routes } from '@/utilities/routes'

interface HeroSectionProps {
  stats: {
    orders: number
    users: number
    products: number
  }
}

export const HeroSection = ({ stats }: HeroSectionProps) => {
  const [loadVideo, setLoadVideo] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches || window.innerWidth < 768) return

    const timer = window.setTimeout(() => {
      setLoadVideo(true)
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <section
      id="hero-section"
      className="relative min-h-[460px] md:min-h-[540px] flex items-center py-14 md:py-20 overflow-hidden"
    >
      {/* Full-bleed atmospheric gaming backdrop */}
      <div className="absolute inset-0 z-0 bg-background">
        <Image
          src="/herovideo_optimized.webp"
          alt={config.NEXT_PUBLIC_SITE_NAME}
          fill
          sizes="100vw"
          className="object-cover"
          priority
          fetchPriority="high"
        />
        {loadVideo && (
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="none"
            aria-hidden="true"
            className="hidden md:block absolute inset-0 w-full h-full object-cover"
          >
            <source src="/herovideo_compressed.mp4" type="video/mp4" />
          </video>
        )}
        <div className="absolute inset-0 bg-black/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
      </div>

      <div className="relative z-10 w-full px-6 lg:px-12 max-w-[1440px] mx-auto">
        <div className="max-w-3xl space-y-5 md:space-y-6 animate-fade-up">
          <p className="font-extrabold tracking-tight leading-[1.02] text-4xl sm:text-5xl md:text-7xl text-foreground uppercase">
            {config.NEXT_PUBLIC_SITE_NAME}
          </p>

          <h1 className="text-xl sm:text-2xl md:text-4xl font-bold tracking-tight text-foreground/95 leading-[1.2] text-balance">
            Key Steam, tài khoản Offline và{' '}
            <span className="text-primary-text">nạp game giá tốt</span>
          </h1>

          <p className="text-muted-foreground text-sm sm:text-base max-w-xl leading-relaxed">
            Giao tự động 24/7 qua VietQR 0% phí. Bảo hành 1 đổi 1, hỗ trợ trực tiếp từ 09:30 đến
            23:00 hằng ngày.
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-4 pt-2">
            <Button asChild size="lg" className="font-semibold gap-2">
              <Link href={Routes.PRODUCTS}>
                <span>Xem sản phẩm</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-muted-foreground tabular-nums">
              <span>
                <strong className="font-bold text-foreground">
                  {stats.orders.toLocaleString('vi-VN')}
                </strong>{' '}
                đơn hàng
              </span>
              <span>
                <strong className="font-bold text-foreground">
                  {stats.users.toLocaleString('vi-VN')}
                </strong>{' '}
                khách hàng
              </span>
              <span>
                <strong className="font-bold text-foreground">
                  {stats.products.toLocaleString('vi-VN')}
                </strong>{' '}
                sản phẩm
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
