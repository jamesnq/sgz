'use client'

import { rechargePayosAction } from '@/app/_actions/rechargeAction'
import { RechargePayosSchema } from '@/app/_actions/schema'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { trackFunnelEvent } from '@/utilities/analytics'
import { formatPrice } from '@/utilities/formatPrice'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { z } from 'zod'

const QUICK_AMOUNTS = [20000, 50000, 100000, 200000, 500000]

function RechargeBank({ defaultAmount }: { defaultAmount?: number }) {
  const form = useForm<z.infer<typeof RechargePayosSchema>>({
    resolver: zodResolver(RechargePayosSchema as any),
    defaultValues: {
      amount: defaultAmount,
    },
  })

  const [paymentUrl, setPaymentUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)

  useEffect(() => {
    if (defaultAmount && defaultAmount >= 2000) {
      form.setValue('amount', defaultAmount)
    }
  }, [defaultAmount, form])

  async function onSubmit(values: z.infer<typeof RechargePayosSchema>) {
    // Open tab synchronously within user gesture to prevent mobile Safari/Chrome popup blocking
    const paymentTab = window.open('', '_blank', 'noopener,noreferrer')
    try {
      setIsLoading(true)
      const res = await rechargePayosAction(values)

      if (!res?.data?.checkoutUrl) {
        paymentTab?.close()
        const errorMsg =
          typeof res?.serverError === 'string'
            ? res.serverError
            : 'Không thể tạo liên kết thanh toán'
        toast.error(errorMsg)
        return
      }

      const url = res.data.checkoutUrl
      setPaymentUrl(url)
      trackFunnelEvent('payos_qr_opened', {
        source: 'recharge_dialog',
        amount: Number(values.amount),
      })
      if (paymentTab) {
        paymentTab.location.href = url
      } else {
        setShowPaymentDialog(true)
      }
      toast.success('Đã mở trang thanh toán')
      setShowPaymentDialog(true)
    } catch (error) {
      paymentTab?.close()
      const errorMessage =
        error instanceof Error ? error.message : 'Có lỗi xảy ra khi tạo liên kết thanh toán'
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleManualRedirect = () => {
    if (paymentUrl) {
      window.open(paymentUrl, '_blank', 'noopener,noreferrer')
      setShowPaymentDialog(false)
    }
  }

  return (
    <>
      <div className="border border-border bg-card rounded-lg p-4">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-foreground">
            Chuyển khoản QR ngân hàng (PayOS, 0% phí)
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Số dư được cộng tự động sau vài giây khi chuyển khoản thành công.
          </p>
        </div>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit as any)} className="flex flex-col gap-5">
            <FormField
              control={form.control as any}
              name="amount"
              render={({ field }: any) => (
                <FormItem>
                  <FormControl>
                    <div className="flex flex-col space-y-3">
                      <div className="flex space-x-2 items-center">
                        <Input
                          className="flex-1 bg-background border-border text-foreground placeholder:text-muted-foreground tabular-nums"
                          type="text"
                          inputMode="numeric"
                          {...field}
                          value={field.value ? Number(field.value).toLocaleString('en-US') : ''}
                          onChange={(e) => {
                            const rawValue = e.target.value.replace(/,/g, '')
                            const parsedValue = parseInt(rawValue, 10)
                            field.onChange(isNaN(parsedValue) ? undefined : parsedValue)
                          }}
                          placeholder="Nhập số tiền muốn nạp"
                        />
                        <span className="font-medium text-muted-foreground">VND</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_AMOUNTS.map((amount) => (
                          <Button
                            key={amount}
                            type="button"
                            variant="outline"
                            size="sm"
                            className="font-normal tabular-nums"
                            onClick={() => {
                              form.setValue('amount', amount, { shouldValidate: true })
                            }}
                          >
                            {formatPrice(amount)}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </FormControl>
                  <FormMessage className="text-red-400" />
                </FormItem>
              )}
            />
            <Button className="w-full sm:w-auto" type="submit" disabled={isLoading}>
              {isLoading ? 'Đang tạo mã QR...' : 'Tạo mã QR nạp tiền'}
            </Button>
          </form>
        </Form>
      </div>

      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="sm:max-w-md border-border bg-card text-foreground">
          <DialogHeader>
            <DialogTitle className="mt-1">Thanh toán QR ngân hàng</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Nhấn nút bên dưới nếu trình duyệt chưa tự mở trang thanh toán.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-center mt-4 border-t border-border pt-4">
            <Button type="button" className="w-full" onClick={handleManualRedirect}>
              Mở trang thanh toán
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function Recharges({ defaultAmount }: { defaultAmount?: number }) {
  return <RechargeBank defaultAmount={defaultAmount} />
}

export function RechargeDialog({
  trigger,
  open,
  onOpenChange,
  defaultAmount,
}: {
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  defaultAmount?: number
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-w-[540px] border-border bg-background text-foreground">
        <DialogHeader>
          <DialogTitle className="text-xl">Nạp tiền vào ví</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Nạp trực tiếp bằng QR ngân hàng hoặc ví điện tử hỗ trợ VietQR.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2">
          <Recharges defaultAmount={defaultAmount} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
