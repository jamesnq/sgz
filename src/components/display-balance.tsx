'use client'

import { formatPrice } from '@/utilities/formatPrice'
import { useAuth } from '@/providers/Auth'
import { RechargeDialog } from './recharge-dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/ui'
import { Plus } from 'lucide-react'

export function DisplayBalance({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth()
  if (!user) return null

  const balanceTrigger = (
    <button
      type="button"
      className="cursor-pointer rounded-md hover:opacity-85 transition-opacity"
      aria-label={`Số dư ví ${formatPrice(user.balance, 'VND')}. Nhấn để nạp tiền.`}
    >
      <span
        className={cn(
          'inline-flex items-center justify-center font-bold text-foreground whitespace-nowrap tabular-nums',
          compact ? 'px-1.5 py-0.5 text-xs' : 'px-3 py-1 text-sm min-w-[80px]',
        )}
      >
        {formatPrice(user.balance, 'VND')}
      </span>
    </button>
  )

  return <RechargeDialog trigger={balanceTrigger} />
}

export function RechargeButton({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth()
  if (!user) return null

  const plusButtonTrigger = (
    <Button
      type="button"
      aria-label="Nạp tiền vào ví"
      className={cn(
        'p-0 bg-primary hover:bg-primary-hover text-primary-foreground transition-colors flex items-center justify-center',
        compact ? 'rounded-md size-6' : 'rounded-lg size-8',
      )}
      variant="default"
      size="clear"
    >
      <Plus className={compact ? 'size-3.5' : 'size-4'} aria-hidden="true" />
    </Button>
  )

  return <RechargeDialog trigger={plusButtonTrigger} />
}

export function UserBalanceWidget({
  compact = false,
  className,
}: {
  compact?: boolean
  className?: string
}) {
  const { user } = useAuth()
  if (!user) return null

  return (
    <div
      className={cn(
        'flex items-center bg-card border border-border',
        compact ? 'gap-1 py-1 px-1.5 rounded-lg' : 'gap-2 py-1.5 px-2 rounded-xl',
        className,
      )}
    >
      <DisplayBalance compact={compact} />
      <RechargeButton compact={compact} />
    </div>
  )
}
