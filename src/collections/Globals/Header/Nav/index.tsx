'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogOut, Menu } from 'lucide-react'

import { Routes } from '@/utilities/routes'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Logo } from '@/components/Logo/Logo'
import { UserBalanceWidget } from '@/components/display-balance'
import NovuInbox from '@/components/novu-inbox'
import { useAuth } from '@/providers/Auth'
import { cn } from '@/utilities/ui'

import { HeaderSearch } from '../HeaderSearch.client'
import AuthDialog from '../AuthDialog'
import { useAffiliateStatus } from '../Component.client'

export const navItems = [
  { label: 'Trang chủ', href: Routes.HOME, sectionId: 'hero-section' },
  { label: 'Sản phẩm', href: Routes.PRODUCTS, sectionId: 'products-section' },
  { label: 'Bài viết', href: Routes.POSTS, sectionId: 'posts-section' },
  { label: 'Liên hệ', href: '#footer', sectionId: 'footer' },
]

export const HeaderNav: React.FC = () => {
  const pathname = usePathname()

  return (
    <nav aria-label="Điều hướng chính" className="flex gap-7 items-center font-sans text-sm">
      {navItems.map((item) => {
        let isActive = false
        if (item.href === '/') {
          isActive = pathname === '/'
        } else if (!item.href.includes('#')) {
          isActive = pathname.startsWith(item.href)
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'py-1 transition-colors duration-200',
              isActive
                ? 'text-primary-text font-semibold border-b-2 border-primary'
                : 'text-muted-foreground font-medium hover:text-foreground',
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

export const MobileNav: React.FC<{ santaHat?: boolean }> = ({ santaHat = false }) => {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const sheetContentRef = React.useRef<HTMLDivElement>(null)
  const { user, logout } = useAuth()
  const { data: isAffiliate = false } = useAffiliateStatus(user?.id)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Mở menu"
          className="lg:hidden size-9 shrink-0 rounded-lg text-foreground hover:bg-surface-hover"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        ref={sheetContentRef}
        side="right"
        tabIndex={-1}
        className="w-[300px] sm:w-[340px] bg-background border-l border-border overflow-y-auto flex flex-col p-6 outline-none focus:outline-none"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          const container = (e.currentTarget || e.target) as HTMLElement | null
          container?.focus()
        }}
      >
        <SheetHeader className="pb-5 border-b border-border text-left">
          <SheetTitle asChild>
            <Link href={Routes.HOME} onClick={() => setOpen(false)} className="inline-block">
              <Logo loading="lazy" santaHat={santaHat} className="h-[34px] w-auto" />
            </Link>
          </SheetTitle>
          <SheetDescription className="hidden">Menu điều hướng</SheetDescription>
        </SheetHeader>

        <div className="py-5 flex flex-col gap-5 flex-1">
          <HeaderSearch className="w-full flex" />
          <nav aria-label="Điều hướng di động" className="flex flex-col gap-3">
            {navItems.map((item) => {
              let isActive = false
              if (item.href === '/') {
                isActive = pathname === '/'
              } else if (!item.href.includes('#')) {
                isActive = pathname.startsWith(item.href)
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'py-1 text-base transition-colors',
                    isActive
                      ? 'text-primary-text font-semibold'
                      : 'text-muted-foreground font-medium hover:text-foreground',
                  )}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="pt-5 border-t border-border mt-auto pb-2">
          {user ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <UserBalanceWidget />
                <NovuInbox />
              </div>
              <div className="bg-card rounded-xl p-3 flex items-center justify-between border border-border">
                <div className="flex flex-col overflow-hidden mr-3">
                  <span className="text-foreground font-semibold text-sm">Tài khoản</span>
                  <span className="text-muted-foreground text-xs truncate w-full">
                    {user.email}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Đăng xuất"
                  onClick={() => {
                    logout()
                    setOpen(false)
                  }}
                  className="text-error hover:bg-destructive/15 shrink-0"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {Routes.USER_NAV.filter((item) => {
                  if (item.href === Routes.AFFILIATE && !isAffiliate) {
                    return false
                  }
                  return true
                }).map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-lg bg-card border border-border hover:border-primary/50 hover:text-primary-text transition-colors text-xs text-foreground/90 font-medium text-center"
                  >
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <AuthDialog>
                <Button className="w-full font-semibold bg-primary hover:bg-primary-hover text-primary-foreground">
                  Đăng nhập
                </Button>
              </AuthDialog>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
