'use client'

import Link from 'next/link'
import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { LucideLogOut, Search } from 'lucide-react'

import { Logo } from '@/components/Logo/Logo'
import { CommandSearchDialog, openCommandSearch } from '@/components/CommandSearch'
import { SnowToggleButton } from '@/components/seasonal/SnowToggleButton'
import type { SeasonalTheme } from '@/components/seasonal/types'
import { UserBalanceWidget } from '@/components/display-balance'
import NovuInbox from '@/components/novu-inbox'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button, type ButtonProps } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/providers/Auth'
import { Routes } from '@/utilities/routes'
import { cn } from '@/utilities/ui'

import AuthDialog from './AuthDialog'
import { HeaderNav, MobileNav } from './Nav'
import { HeaderSearch } from './HeaderSearch.client'

export function useAffiliateStatus(userId?: number | string | null) {
  return useQuery({
    queryKey: ['affiliate-status', userId],
    queryFn: async () => {
      const res = await fetch('/api/affiliate/status')
      if (!res.ok) return false
      const data = await res.json()
      return Boolean(data?.isAffiliate)
    },
    enabled: Boolean(userId),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  })
}

interface AuthDropdownProps
  extends React.ComponentPropsWithRef<typeof DropdownMenuTrigger>,
    ButtonProps {}

export function AuthDropdown({ className, ...props }: AuthDropdownProps) {
  const { user, logout } = useAuth()
  const { data: isAffiliate = false } = useAffiliateStatus(user?.id)

  if (!user) {
    return <AuthDialog />
  }

  const initials = user.email
    .split(' ')
    .slice(0, 2)
    .map((x: string) => x.at(0)?.toUpperCase())
    .join('')

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="secondary"
          aria-label="Menu tài khoản"
          className={cn(
            'size-10 rounded-full bg-card border border-border hover:bg-surface-hover transition-colors p-0',
            className,
          )}
          {...props}
        >
          <Avatar className="size-9">
            <AvatarImage src="#" alt={user.email ?? ''} />
            <AvatarFallback className="bg-transparent text-foreground font-bold text-sm">
              {initials}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-60 bg-popover border-border rounded-xl shadow-xl overflow-hidden"
        align="end"
        forceMount
      >
        <DropdownMenuLabel className="font-normal p-4">
          <div className="flex flex-col space-y-1 text-foreground">
            <p className="text-sm font-semibold leading-none">Tài khoản</p>
            <p className="text-xs text-muted-foreground mt-1.5 w-full truncate">{user.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-border" />
        <React.Suspense
          fallback={
            <div className="flex flex-col space-y-1.5 p-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full rounded-md" />
              ))}
            </div>
          }
        >
          <DropdownMenuGroup className="p-2">
            {Routes.USER_NAV.filter((item) => {
              if (item.href === Routes.AFFILIATE && !isAffiliate) {
                return false
              }
              return true
            }).map((item) => (
              <DropdownMenuItem
                key={item.label}
                asChild
                className="focus:bg-primary focus:text-primary-foreground text-foreground/90 rounded-lg cursor-pointer"
              >
                <Link href={item.href}>
                  <item.icon className="mr-3 size-4" aria-hidden="true" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </React.Suspense>
        <DropdownMenuSeparator className="bg-border" />
        <div className="p-2">
          <DropdownMenuItem
            asChild
            className="focus:bg-destructive/20 focus:text-error text-error rounded-lg cursor-pointer transition-colors"
          >
            <button type="button" onClick={logout} className="flex w-full items-center">
              <LucideLogOut className="mr-3 size-4" aria-hidden="true" />
              <span className="font-medium">Đăng xuất</span>
            </button>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface HeaderClientProps {
  seasonalTheme?: SeasonalTheme
  enableSnow?: boolean
  santaHat?: boolean
}

export const HeaderClient: React.FC<HeaderClientProps> = ({
  seasonalTheme = 'none',
  enableSnow = false,
  santaHat = false,
}) => {
  const showSnowToggle = seasonalTheme === 'christmas' && enableSnow

  return (
    <>
      <header className="seasonal-header-surface backdrop-blur-md font-sans antialiased sticky top-0 z-40 transition-colors duration-300 min-h-[72px]">
        <div className="flex justify-between items-center w-full px-4 sm:px-6 lg:px-12 h-[72px] max-w-[1440px] mx-auto gap-3">
          <div className="flex items-center gap-4 lg:gap-10 shrink-0">
            <Link href={Routes.HOME} className="flex items-center shrink-0">
              <Logo
                loading="eager"
                priority="high"
                santaHat={santaHat}
                className="aspect-square object-contain"
              />
            </Link>
            <div className="hidden lg:flex shrink-0">
              <HeaderNav />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 lg:gap-4 shrink-0 ml-auto">
            <div className="hidden lg:flex items-center gap-3">
              <HeaderSearch />
              {showSnowToggle && <SnowToggleButton />}
              <UserBalanceWidget />
              <NovuInbox />
              <AuthDropdown />
            </div>

            {/* Mobile top bar: expose Search + Balance outside hamburger */}
            <div className="flex lg:hidden items-center gap-1.5">
              <UserBalanceWidget compact />
              {showSnowToggle && <SnowToggleButton className="size-9" />}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={openCommandSearch}
                aria-label="Tìm kiếm sản phẩm"
                className="size-9 shrink-0 rounded-lg text-foreground hover:bg-surface-hover"
              >
                <Search className="size-5" aria-hidden="true" />
              </Button>
              <MobileNav santaHat={santaHat} />
            </div>
          </div>
        </div>
      </header>
      <CommandSearchDialog />
    </>
  )
}
