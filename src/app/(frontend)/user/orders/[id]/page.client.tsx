'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Receipt,
  RotateCcw,
} from 'lucide-react'
import { hasText } from '@payloadcms/richtext-lexical/shared'

import { Shell } from '@/components/shell'
import { Media } from '@/components/Media'
import RichText from '@/components/RichText'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Order, Product, ProductVariant } from '@/payload-types'
import { thankYouMessage, workingTime } from '@/utilities/constants-react'
import { trackFunnelEvent } from '@/utilities/analytics'
import { formatOrderDate } from '@/utilities/formatOrderDate'
import { formatPrice } from '@/utilities/formatPrice'
import { getOrderStatus, orderStatusColors } from '@/utilities/getOrderStatus'
import { Routes } from '@/utilities/routes'
import { cn } from '@/utilities/ui'
import { UpdateOrderShippingForm } from './components/UpdateOrderShippingForm'

function extractLexicalText(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const record = node as Record<string, any>
  if (typeof record.text === 'string') return record.text
  if (Array.isArray(record.children)) {
    const joined = record.children.map(extractLexicalText).join('')
    if (record.type === 'paragraph' || record.type === 'listitem' || record.type === 'heading') {
      return `${joined}\n`
    }
    return joined
  }
  if (record.root) {
    return extractLexicalText(record.root).trim()
  }
  return ''
}

function CopyButton({
  value,
  label = 'Sao chép',
  className,
}: {
  value: string
  label?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = value
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      } catch {
        // ignore
      }
      document.body.removeChild(textarea)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleCopy}
      className={cn('h-8 gap-1.5 text-xs', className)}
    >
      {copied ? (
        <>
          <Check className="size-3.5 text-success" aria-hidden="true" />
          <span>Đã chép</span>
        </>
      ) : (
        <>
          <Copy className="size-3.5" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </Button>
  )
}

function OrderStatusStepper({ status }: { status: Order['status'] }) {
  if (status === 'REFUND') {
    return (
      <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 flex items-center gap-3">
        <RotateCcw className="size-5 shrink-0 text-error" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-foreground">Đơn hàng đã được hoàn trả</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Số tiền thanh toán đã được hoàn lại vào ví của bạn.
          </p>
        </div>
      </div>
    )
  }

  const activeStep =
    status === 'COMPLETED' ? 3 : status === 'IN_PROCESS' || status === 'USER_UPDATE' ? 2 : 1

  const steps = [
    {
      index: 1,
      title: 'Đã đặt hàng',
      description: 'Đơn đã ghi nhận',
      icon: Receipt,
    },
    {
      index: 2,
      title: status === 'USER_UPDATE' ? 'Cần cập nhật' : 'Đang xử lý',
      description:
        status === 'USER_UPDATE' ? 'Vui lòng bổ sung thông tin' : 'Kiểm tra và chuẩn bị hàng',
      icon: status === 'USER_UPDATE' ? AlertCircle : Clock,
    },
    {
      index: 3,
      title: 'Hoàn thành',
      description: 'Đã giao thông tin hàng',
      icon: CheckCircle2,
    },
  ]

  return (
    <div
      className="rounded-xl border border-border bg-card p-5"
      aria-label="Tiến trình đơn hàng"
    >
      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-2">
        {steps.map((step, idx) => {
          const isCompleted = activeStep > step.index || (step.index === 3 && activeStep === 3)
          const isCurrent = activeStep === step.index && status !== 'COMPLETED'
          const isNeedsAction = isCurrent && status === 'USER_UPDATE'
          const StepIcon = step.icon

          return (
            <li key={step.index} className="relative flex items-start sm:flex-col sm:items-center gap-3 sm:gap-2 sm:text-center">
              {idx < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  className={cn(
                    'hidden sm:block absolute top-5 left-[calc(50%+24px)] right-[calc(-50%+24px)] h-px',
                    activeStep > step.index ? 'bg-success' : 'bg-border',
                  )}
                />
              )}

              <div
                className={cn(
                  'relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors',
                  isCompleted && 'border-success/50 bg-success/15 text-success',
                  isCurrent && !isNeedsAction && 'border-primary bg-primary/15 text-primary-text',
                  isNeedsAction && 'border-warning bg-warning/15 text-warning',
                  !isCompleted && !isCurrent && 'border-border bg-surface-inset text-muted-foreground',
                )}
              >
                <StepIcon className="size-4" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <p
                  className={cn(
                    'text-sm font-semibold',
                    isCompleted || isCurrent ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {step.title}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function OrderCard({ order, className }: { order: Order; className?: string }) {
  const variant = order.productVariant as ProductVariant
  const product = (variant.product as Product) || null
  const image = variant.image || product?.image

  return (
    <Card className={cn('bg-card border-border', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-start gap-4">
          <div className="relative w-[132px] shrink-0 aspect-video bg-surface-inset rounded-lg overflow-hidden">
            <Media resource={image} className="h-full w-full" imgClassName="h-full w-full object-cover" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <Link
              href={product?.slug ? Routes.product(product?.slug, variant?.id) : '#'}
              className="font-semibold text-foreground hover:text-primary-text transition-colors line-clamp-2"
            >
              {variant.name || product?.name || 'Không xác định'}
            </Link>
            <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
              <span>Mã đơn:</span>
              <span className="font-mono font-semibold text-foreground">#{order.id}</span>
              <CopyButton value={`#${order.id}`} label="Chép mã" className="h-6 px-2 text-[11px]" />
            </div>
            <div className="text-xs font-medium">{getOrderStatus(order.status)}</div>
          </div>
        </div>
      </CardHeader>
      <hr className="mx-6 mb-3 border-t border-border" />
      <CardContent className="space-y-2.5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Thời gian</span>
          <span className="tabular-nums text-foreground">
            {formatOrderDate(new Date(order.createdAt))}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Số lượng</span>
          <span className="tabular-nums text-foreground">x{order.quantity}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Tạm tính</span>
          <span className="tabular-nums text-foreground">{formatPrice(order.subTotal, 'VND')}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Giảm giá</span>
          <span className="tabular-nums text-foreground">
            {formatPrice(order.totalDiscount, 'VND')}
          </span>
        </div>
      </CardContent>
      <hr className="mx-6 mb-3 border-t border-border" />
      <CardFooter>
        <div className="w-full flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Tổng tiền</span>
          <span className="text-base font-bold text-primary-text tabular-nums">
            {formatPrice(order.totalPrice, 'VND')}
          </span>
        </div>
      </CardFooter>
    </Card>
  )
}

const PageClient = ({ order }: { order: Order }) => {
  const router = useRouter()

  const deliveryContent = useMemo(() => {
    if (hasText(order.deliveryContent)) return order.deliveryContent
    if (order.status === 'COMPLETED') {
      return (order.productVariant as ProductVariant).fixedStock
    }
    return null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.deliveryContent, order.productVariant, order.status, order.updatedAt])

  const plainDeliveryText = useMemo(() => extractLexicalText(deliveryContent), [deliveryContent])

  useEffect(() => {
    // Stop polling once order reaches a terminal state
    if (order.status === 'COMPLETED' || order.status === 'REFUND') {
      return
    }

    let intervalId: NodeJS.Timeout | null = null

    const startRefresh = () => {
      if (!intervalId) {
        intervalId = setInterval(() => {
          router.refresh()
        }, 10000)
      }
    }

    const stopRefresh = () => {
      if (intervalId) {
        clearInterval(intervalId)
        intervalId = null
      }
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopRefresh()
      } else {
        startRefresh()
      }
    }

    const handleFocus = () => {
      router.refresh()
      startRefresh()
    }

    if (!document.hidden) {
      startRefresh()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleFocus)

    return () => {
      stopRefresh()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleFocus)
    }
  }, [router, order.status])

  useEffect(() => {
    if (order.status !== 'COMPLETED' || typeof window === 'undefined') return
    const key = `sgz_tracked_order_completed_${order.id}`
    try {
      if (window.sessionStorage.getItem(key)) return
      window.sessionStorage.setItem(key, '1')
    } catch {
      // Ignore storage access errors in restricted WebViews
    }
    const variant = order.productVariant
    trackFunnelEvent('order_completed', {
      order_id: order.id,
      total_price: order.totalPrice,
      quantity: order.quantity,
      product_variant_id: typeof variant === 'object' && variant !== null ? variant.id : undefined,
    })
  }, [order.id, order.status, order.totalPrice, order.quantity, order.productVariant])

  return (
    <Shell className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground">Chi tiết đơn hàng</h1>
        <Link
          href={Routes.ORDERS}
          className="text-sm font-medium text-primary-text underline hover:text-foreground transition-colors"
        >
          Quay lại
        </Link>
      </div>

      <OrderStatusStepper status={order.status} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-sm">
        <div className="lg:col-span-5 flex flex-col gap-4">
          <OrderCard order={order} />
        </div>

        <div className="lg:col-span-7 flex flex-col gap-4">
          {order.status === 'USER_UPDATE' && (
            <Card className="border-warning/40 bg-warning/10">
              <CardContent className="p-4 text-foreground">
                <div className="text-warning font-medium">
                  Đơn hàng cần bổ sung thông tin. Vui lòng cập nhật ở biểu mẫu bên dưới để nhân
                  viên tiếp tục xử lý.
                </div>
              </CardContent>
            </Card>
          )}

          {order.status === 'IN_PROCESS' && (
            <Card className="border-border bg-card">
              <CardContent className="p-4">
                <div style={{ color: orderStatusColors.IN_PROCESS }}>
                  Nhân viên đang xử lý đơn hàng của bạn. Vui lòng chú ý nếu có yêu cầu bổ sung
                  thông tin.
                </div>
              </CardContent>
            </Card>
          )}

          {!['COMPLETED', 'REFUND', 'IN_PROCESS'].includes(order.status) ? (
            <div className="space-y-2">
              {workingTime}
              <p className="text-muted-foreground text-xs leading-relaxed px-1">
                Nếu đơn hàng chờ xử lý lâu hơn dự kiến hoặc cần hỗ trợ, bạn có thể nhắn trực tiếp
                qua Facebook Messenger hoặc Discord.
              </p>
            </div>
          ) : (
            thankYouMessage
          )}

          {hasText(order.message) && (
            <Card className="bg-card border-border">
              <CardHeader className="font-semibold text-foreground pb-2">Lời nhắn</CardHeader>
              <CardContent>
                <RichText data={order.message as any} enableGutter={false} />
              </CardContent>
            </Card>
          )}

          {hasText(deliveryContent) && (
            <Card className="bg-card border-success/40">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <span className="font-semibold text-foreground">Thông tin hàng</span>
                {plainDeliveryText && (
                  <CopyButton value={plainDeliveryText} label="Sao chép thông tin" />
                )}
              </CardHeader>
              <CardContent className="pt-0">
                <RichText
                  className="pt-0"
                  data={deliveryContent as any}
                  enableGutter={false}
                />
              </CardContent>
            </Card>
          )}

          {(order.formSubmission as any)?.form && (
            <UpdateOrderShippingForm
              key={(order.formSubmission as any).updatedAt.toString()}
              order={order}
              disabled={order.status === 'REFUND' || order.status === 'COMPLETED'}
            />
          )}
        </div>
      </div>
    </Shell>
  )
}

export default PageClient
