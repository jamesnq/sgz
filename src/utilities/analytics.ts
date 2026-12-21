'use client'

import posthog from 'posthog-js'

export type FunnelEventMap = {
  product_viewed: {
    product_id: number
    product_slug: string | null | undefined
    product_name: string
    min_price?: number
    max_price?: number
    max_discount?: number
  }
  variant_selected: {
    product_id: number
    product_slug: string | null | undefined
    variant_id: number
    variant_name: string
    price: number
    status: string
  }
  search_performed: {
    query: string
    source?: 'products_page' | 'header'
  }
  voucher_applied: {
    code: string
    discount_amount: number
    product_id?: number
    variant_id?: number
    total_price: number
  }
  checkout_clicked: {
    product_id: number
    variant_id: number
    quantity: number
    total_price: number
    voucher_code?: string
    needs_topup: boolean
  }
  payos_qr_opened: {
    source: 'shortfall_checkout' | 'recharge_dialog' | 'payos_status_page'
    amount: number
    order_code?: string | number
    product_id?: number
    variant_id?: number
  }
  order_completed: {
    order_id: number
    total_price: number
    quantity: number
    product_variant_id?: number
  }
  support_clicked: {
    channel: 'messenger' | 'facebook' | 'discord' | 'email'
    location: 'floating_widget' | 'contact_page' | 'out_of_stock'
  }
}

export function trackFunnelEvent<K extends keyof FunnelEventMap>(
  event: K,
  properties: FunnelEventMap[K],
): void {
  if (typeof window === 'undefined') return
  try {
    if (!posthog || typeof posthog.capture !== 'function') return
    posthog.capture(event, properties)
  } catch {
    // Ignore analytics errors so checkout and navigation are never blocked
  }
}
