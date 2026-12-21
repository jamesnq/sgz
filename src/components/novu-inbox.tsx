'use client'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { config } from '@/config'
import { useAuth } from '@/providers/Auth'
import payloadClient from '@/utilities/payloadClient'
import { Inbox, NovuProvider, useNovu } from '@novu/react'
import { useQuery } from '@tanstack/react-query'
import { BellIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { PaginatedDocs } from 'payload'
import { useEffect, useMemo, useState } from 'react'
import { Button } from './ui/button'

interface NovuChannel {
  id: string
  subscriberId: string
  hash: string
  label?: string
}

const CHANNEL_PREFERENCE_KEY = 'sgz-novu-channel-preference'

function NovuNotificationHandler() {
  const { on } = useNovu()
  const router = useRouter()

  useEffect(() => {
    const cleanup = on('notifications.notification_received', ({ result }) => {
      if (typeof window === 'undefined') return
      if (result.redirect && window.location.pathname === result.redirect.url) {
        router.refresh()
      }
    })

    return () => {
      if (typeof cleanup === 'function') cleanup()
    }
  }, [on, router])

  return null
}

export default function NovuInbox() {
  const router = useRouter()
  const { user } = useAuth()
  const [currentChannel, setCurrentChannel] = useState<{
    subscriberId: string
    hash: string
    label?: string
  } | null>(null)
  const [savedPreferenceId, setSavedPreferenceId] = useState<string | null>(null)

  const hasAdditionalRoles = user?.roles && user.roles.some((role) => role !== 'user')

  const { data: fetchedChannels } = useQuery({
    queryKey: ['novuChannels'],
    queryFn: async () => {
      return await payloadClient.find({
        collection: 'novu-channels',
      })
    },
    refetchOnWindowFocus: false,
    select: (x: PaginatedDocs<NovuChannel>) => x.docs,
    enabled: !!hasAdditionalRoles && !!user?.id,
  })

  useEffect(() => {
    try {
      const savedId = localStorage.getItem(CHANNEL_PREFERENCE_KEY)
      if (savedId) {
        setSavedPreferenceId(savedId)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const channels = useMemo(() => {
    if (!user?.id || !user.novuHash) return []

    const userChannel: NovuChannel = {
      id: user.id.toString(),
      subscriberId: user.id.toString(),
      hash: user.novuHash,
      label: 'user',
    }

    if (!fetchedChannels || fetchedChannels.length === 0) {
      return [userChannel]
    }

    return [userChannel, ...fetchedChannels]
  }, [user, fetchedChannels])

  useEffect(() => {
    if (!user?.id || !user.novuHash || channels.length === 0) return

    if (savedPreferenceId) {
      const savedChannel = channels.find((channel) => channel.subscriberId === savedPreferenceId)
      if (savedChannel) {
        setCurrentChannel({
          subscriberId: savedChannel.subscriberId,
          hash: savedChannel.hash,
          label: savedChannel.label,
        })
        return
      }
    }

    const userChannel = channels[0] as NovuChannel
    setCurrentChannel({
      subscriberId: userChannel.subscriberId,
      hash: userChannel.hash,
      label: userChannel.label,
    })
  }, [user, channels, savedPreferenceId])

  useEffect(() => {
    if (currentChannel) {
      try {
        localStorage.setItem(CHANNEL_PREFERENCE_KEY, currentChannel.subscriberId)
      } catch {
        // ignore storage errors
      }
    }
  }, [currentChannel])

  if (!user?.id || !user.novuHash || !currentChannel) return null

  // Single NovuProvider wraps both listener and Inbox so @novu/react reuses one WebSocket connection
  return (
    <div className="flex items-center">
      {hasAdditionalRoles && channels.length > 1 && (
        <Select
          value={currentChannel.subscriberId}
          onValueChange={(value) => {
            const selected = channels.find((channel) => channel.subscriberId === value)
            if (selected && selected.subscriberId && selected.hash) {
              setCurrentChannel({
                subscriberId: selected.subscriberId,
                hash: selected.hash,
                label: selected.label,
              })
            }
          }}
        >
          <SelectTrigger className="w-auto min-w-[140px] max-w-[180px] mr-2 h-8 text-xs">
            <SelectValue placeholder="Chọn kênh" />
          </SelectTrigger>
          <SelectContent>
            {channels.map((channel: NovuChannel) => (
              <SelectItem
                key={channel.subscriberId}
                value={channel.subscriberId}
                className="text-xs"
              >
                {channel.label || channel.subscriberId}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <NovuProvider
        key={currentChannel.subscriberId}
        applicationIdentifier={config.NEXT_PUBLIC_NOVU_APPLICATION_IDENTIFIER}
        subscriberId={currentChannel.subscriberId}
        subscriberHash={currentChannel.hash}
      >
        <NovuNotificationHandler />
        <Inbox
          localization={{
            'inbox.filters.dropdownOptions.unread': 'Chỉ chưa đọc',
            'inbox.filters.dropdownOptions.default': 'Chưa đọc & đã đọc',
            'inbox.filters.dropdownOptions.archived': 'Đã lưu trữ',
            'inbox.filters.labels.unread': 'Chưa đọc',
            'inbox.filters.labels.default': 'Thông báo',
            'inbox.filters.labels.archived': 'Đã lưu trữ',
            'notifications.emptyNotice': 'Không có thông báo',
            'notifications.actions.readAll': 'Đánh dấu tất cả là đã đọc',
            'notifications.actions.archiveAll': 'Lưu trữ tất cả',
            'notifications.actions.archiveRead': 'Lưu trữ đã đọc',
            'notification.actions.read.tooltip': 'Đánh dấu là đã đọc',
            'notification.actions.unread.tooltip': 'Đánh dấu là chưa đọc',
            'notifications.newNotifications': ({
              notificationCount,
            }: {
              notificationCount: number
            }) => `${notificationCount > 99 ? '99+' : notificationCount} thông báo mới`,
            'notification.actions.archive.tooltip': 'Lưu trữ',
            'notification.actions.unarchive.tooltip': 'Bỏ lưu trữ',
            'preferences.title': 'Tùy chọn thông báo',
            'preferences.global': 'Tùy chọn chung',
            'preferences.workflow.disabled.notice':
              'Liên hệ quản trị viên để chỉnh sửa thông báo bắt buộc này.',
            'preferences.workflow.disabled.tooltip': 'Liên hệ quản trị viên để chỉnh sửa',
            dynamic: {
              welcome: 'Xin chào',
              'new-order': 'Đơn hàng mới',
              'order-update': 'Đơn hàng cập nhật',
            },
            locale: 'vi-VN',
          }}
          appearance={
            {
              variables: {
                colorBackground: 'hsl(var(--popover))',
                colorPrimary: 'hsl(var(--primary))',
                colorSecondary: 'hsl(var(--secondary))',
                colorForeground: 'hsl(var(--popover-foreground))',
                colorPrimaryForeground: 'hsl(var(--primary-foreground))',
                colorSecondaryForeground: 'hsl(var(--secondary-foreground))',
              },
            } as any
          }
          renderBell={(unreadCount: number | { total?: number }) => {
            const count =
              typeof unreadCount === 'number' ? unreadCount : Number(unreadCount?.total ?? 0)
            return (
              <Button
                type="button"
                aria-label={count > 0 ? `Thông báo (${count} chưa đọc)` : 'Thông báo'}
                className="rounded-full relative size-9 !p-0 flex items-center justify-center transition-colors hover:bg-surface-hover"
                variant="ghost"
              >
                <BellIcon className="size-5 text-primary-text" aria-hidden="true" />
                {count > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold tabular-nums text-primary-foreground bg-primary rounded-full">
                    {count > 99 ? '99+' : count}
                  </span>
                )}
              </Button>
            )
          }}
          routerPush={(path: string) =>
            window.location.href == path ? router.refresh() : router.push(path)
          }
          placement="bottom-end"
        />
      </NovuProvider>
    </div>
  )
}
