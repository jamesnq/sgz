'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { createContext, useContextSelector } from 'use-context-selector'

import { Media } from '@/components/Media'
import { Form, Product, ProductVariant } from '@/payload-types'

import { checkoutAction } from '@/app/_actions/checkoutAction'
import { checkoutPayosAction } from '@/app/_actions/checkoutPayosAction'
import { InsufficientBalanceDialog } from '@/components/InsufficientBalanceDialog'
import { getAvailableVouchersAction, type AvailableVoucher } from '@/app/_actions/getAvailableVouchersAction'
import { validateVoucherAction } from '@/app/_actions/validateVoucherAction'
import { fields } from '@/blocks/Form/fields'
import AuthDialog from '@/collections/Globals/Header/AuthDialog'
import { RechargeDialog } from '@/components/recharge-dialog'
import { RecentlyViewed } from '@/components/RecentlyViewed'
import { ProductCard } from '@/components/ProductCard'
import { addRecentlyViewed } from '@/utilities/recentlyViewed'
import RichText from '@/components/RichText'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAuth } from '@/providers/Auth'
import calculateDiscountPercentage from '@/utilities/calculateDiscountPercentage'
import { workingTime, instantDelivery } from '@/utilities/constants-react'
import { formatPrice } from '@/utilities/formatPrice'
import { Routes } from '@/utilities/routes'
import { cn } from '@/utilities/ui'
import { trackFunnelEvent } from '@/utilities/analytics'
import { useActionWarper } from '@/utilities/useActionWarper'
import { validateRequiredFields } from '@/utilities/validateFormFields'
import { hasText } from '@payloadcms/richtext-lexical/shared'
import {
  ArrowDown,
  Loader2,
  MinusIcon,
  PlusIcon,
  TriangleAlert,
  ChevronLeft,
  ChevronRight,
  Tag,
  Clock,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { parseAsInteger, useQueryState } from 'nuqs'
import { toast } from 'react-toastify'

type ProductPageContextType = {
  product: Product
  quantity: number
  setQuantity: (quantity: number) => void
  incQuantity: (by?: number) => void
  decQuantity: (by?: number) => void
  calc: {
    totalOriginalPrice: number
    totalDiscountPrice: number
    totalPrice: number
  }
  currentVariant: ProductVariant
  shippingInfo: { [key: string]: any }
  isFormValid: boolean
  setCurrentVariant: (variant: ProductVariant) => void
  setShippingInfo: (key: string, value: string | number) => void
  voucherCode: string
  setVoucherCode: (code: string) => void
  appliedVoucherDiscount: number
  setAppliedVoucherDiscount: (amount: number) => void
}

const ProductPageContext = createContext<ProductPageContextType>({} as ProductPageContextType)

function useProductPageContext<Selected>(
  selector: (state: ProductPageContextType) => Selected,
): Selected {
  return useContextSelector(ProductPageContext, selector)
}

function ProductPageProvider({
  children,
  product,
}: {
  children: React.ReactNode
  product: Product
}) {
  const [variantParam, setVariantParam] = useQueryState(
    'variant',
    parseAsInteger.withOptions({
      shallow: true,
    }),
  )

  // Keep track of the previous form ID to prevent unnecessary re-renders
  const previousFormIdRef = React.useRef<string | null>(null)

  const [currentVariant, setCurrentVariant] = React.useState<ProductVariant>(() => {
    if (variantParam && product?.variants) {
      const matchingVariant = (product.variants as ProductVariant[]).find(
        (v) => v.id === variantParam,
      )
      if (matchingVariant) {
        // Initialize the previous form ID ref
        previousFormIdRef.current = matchingVariant.form ? String(matchingVariant.form) : null
        return matchingVariant
      }
    }
    const initialVariant =
      (product?.variants as ProductVariant[])?.find((v) => v.status !== 'STOPPED') ||
      ((product?.variants && product.variants[0]) as ProductVariant)

    // Initialize the previous form ID ref with null check
    if (initialVariant) {
      previousFormIdRef.current = initialVariant.form ? String(initialVariant.form) : null
    }
    return initialVariant
  })

  const [quantity, setQuantity] = React.useState(1)
  const [voucherCode, setVoucherCode] = React.useState('')
  const [appliedVoucherDiscount, setAppliedVoucherDiscount] = React.useState(0)

  // Memoize the shipping info initialization function to prevent unnecessary recalculations
  const getInitShippingInfo = React.useCallback(
    (shippingInfo: { [key: string]: any }, form: Form | null) => {
      if (!form || !form.fields) return {}
      const initShippingInfo = form.fields.reduce(
        (acc, field: any) => {
          acc[field.name] = shippingInfo[field.name] || field.defaultValue || ''
          return acc
        },
        {} as { [key: string]: any },
      )
      return initShippingInfo
    },
    [],
  )

  const [shippingInfo, setShippingInfo] = React.useState<{ [key: string]: any }>(() =>
    getInitShippingInfo({}, currentVariant?.form as Form | null),
  )

  // Memoize form validation to prevent unnecessary recalculations
  const isFormValid = useMemo(() => {
    const form = currentVariant?.form as Form | null
    if (!form || !form.fields) return true
    return validateRequiredFields(form.fields, shippingInfo)
  }, [currentVariant?.form, shippingInfo])

  // Memoize price calculations to prevent unnecessary recalculations
  const calc = useMemo(() => {
    const totalOriginalPrice =
      Math.max(currentVariant.originalPrice, currentVariant.price) * quantity
    const totalPrice = currentVariant.price * quantity
    const totalDiscountPrice = totalOriginalPrice - totalPrice
    return {
      totalOriginalPrice,
      totalDiscountPrice,
      totalPrice,
    }
  }, [currentVariant.originalPrice, currentVariant.price, quantity])

  // Batch state updates in a single function to prevent multiple re-renders
  const handleVariantChange = React.useCallback(
    (variant: ProductVariant) => {
      // Check if the form ID is the same to prevent unnecessary re-renders
      const newFormId = variant.form ? String(variant.form) : null
      const isSameForm = newFormId === previousFormIdRef.current

      // Update the URL parameter
      setVariantParam(variant.id)

      // Update the current variant
      setCurrentVariant(variant)

      trackFunnelEvent('variant_selected', {
        product_id: product.id,
        product_slug: product.slug,
        variant_id: variant.id,
        variant_name: variant.name,
        price: variant.price,
        status: variant.status,
      })

      // Update quantity based on variant limits
      setQuantity((prevQuantity) => {
        if (prevQuantity === 0) return Math.min(variant.min, variant.max)
        return Math.min(prevQuantity, variant.max)
      })

      // Only update shipping info if the form has changed
      if (!isSameForm) {
        const form = variant.form as Form
        if (form) {
          const newShippingInfo = getInitShippingInfo({}, form)
          setShippingInfo(newShippingInfo)
        } else {
          setShippingInfo({})
        }

        // Update the previous form ID reference
        previousFormIdRef.current = newFormId
      }
    },
    [getInitShippingInfo, setVariantParam, product.id, product.slug],
  )

  return (
    <ProductPageContext.Provider
      value={{
        product,
        calc,
        currentVariant,
        setCurrentVariant: handleVariantChange,
        quantity,
        setQuantity,
        incQuantity(by = 1) {
          setQuantity((prev) => prev + by)
        },
        decQuantity(by = 1) {
          setQuantity((prev) => Math.max(1, prev - by))
        },
        shippingInfo,
        isFormValid,
        setShippingInfo: (key, value) => {
          setShippingInfo((prev) => ({ ...prev, [key]: value }))
        },
        voucherCode,
        setVoucherCode,
        appliedVoucherDiscount,
        setAppliedVoucherDiscount,
      }}
    >
      {children}
    </ProductPageContext.Provider>
  )
}

function Head() {
  const product = useProductPageContext((state) => state.product)
  const currentVariant = useProductPageContext((state) => state.currentVariant)
  return (
    <section className="rounded-2xl overflow-hidden border border-border shadow-2xl">
      <Media
        resource={currentVariant?.image || product.image}
        imgClassName="w-full h-auto object-cover aspect-video lg:aspect-auto max-h-[500px]"
        size="(max-width: 1024px) 100vw, 50vw"
        priority={true}
      />
    </section>
  )
}

function MemoizedFormField({ field, onChange }: { field: any; onChange: (value: string) => void }) {
  const Field: React.FC<any> = fields?.[field.blockType as keyof typeof fields]

  if (!Field) return null

  return <Field field={field} onChange={onChange} />
}

// Memoized ShippingForm component
const MemoizedShippingForm = React.memo(
  function ShippingFormInner({ form }: { form: Form }) {
    const setShippingInfo = useProductPageContext((state) => state.setShippingInfo)

    // Create a stable callback factory that returns a callback for each field
    const createFieldChangeHandler = React.useCallback(
      (fieldName: string) => (value: string) => {
        setShippingInfo(fieldName, value)
      },
      [setShippingInfo],
    )

    return (
      <div
        id="shipping-form"
        className="bg-card border border-border rounded-2xl p-6 shadow-xl w-full overflow-hidden"
      >
        <h2 className="text-xl font-bold text-white mb-4">Thông tin đơn hàng</h2>
        <div>
          {form.fields?.map((field: any, index: number) => {
            const Field: React.FC<any> = fields?.[field.blockType as keyof typeof fields]
            if (!Field) return null

            return (
              <div className="mb-4 last:mb-0" key={index}>
                <MemoizedFormField field={field} onChange={createFieldChangeHandler(field.name)} />
              </div>
            )
          })}
        </div>
        {/* Mobile: nút thanh toán ngay dưới form để không phải kéo lên */}
        <div className="mt-6 lg:hidden">
          <FormCheckoutAction />
        </div>
      </div>
    )
  },
  // Custom comparison function to prevent re-renders when form ID is the same
  (prevProps, nextProps) => {
    // Only re-render if the form ID changes
    return prevProps.form?.id === nextProps.form?.id
  },
)

function FormCheckoutAction() {
  const user = useAuth().user
  return user ? (
    <CheckoutButton inForm />
  ) : (
    <AuthDialog>
      <button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-4 flex justify-center items-center rounded-xl font-bold shadow-lg shadow-primary/20 transition-all active:scale-[0.98]">
        Đăng nhập để thanh toán
      </button>
    </AuthDialog>
  )
}

function ShippingForm({ form }: { form: Form }) {
  return <MemoizedShippingForm form={form} />
}

// Memoized checkout button component
const MemoizedCheckoutButton = React.memo(function CheckoutButtonInner({
  inForm = false,
}: {
  inForm?: boolean
}) {
  const router = useRouter()
  const { executeAsync, isExecuting } = useActionWarper(checkoutAction)
  const product = useProductPageContext((state) => state.product)
  const currentVariant = useProductPageContext((state) => state.currentVariant)
  const quantity = useProductPageContext((state) => state.quantity)
  const shippingInfo = useProductPageContext((state) => state.shippingInfo)
  const isFormValid = useProductPageContext((state) => state.isFormValid)
  const voucherCode = useProductPageContext((state) => state.voucherCode)
  const calc = useProductPageContext((state) => state.calc)
  const appliedVoucherDiscount = useProductPageContext((state) => state.appliedVoucherDiscount)
  const { user, fetchMe } = useAuth()
  const [rechargeOpen, setRechargeOpen] = React.useState(false)
  const [shortfallOpen, setShortfallOpen] = React.useState(false)
  const { executeAsync: executePayos, isExecuting: isPayosExecuting } =
    useActionWarper(checkoutPayosAction)

  const userBalance = user?.balance ?? 0
  // Server re-prices on checkout; this only decides which dialog to show
  const totalPrice = Math.max(0, (calc?.totalPrice ?? 0) - (appliedVoucherDiscount || 0))
  const missingAmount = Math.max(0, totalPrice - userBalance)

  const handleRechargeOpenChange = React.useCallback(
    (open: boolean) => {
      setRechargeOpen(open)
      if (!open) {
        fetchMe()
      }
    },
    [fetchMe],
  )

  const checkoutInput = React.useMemo(
    () => ({
      quantity,
      productVariantId: currentVariant.id,
      shippingFields: shippingInfo,
      voucherCode: voucherCode || undefined,
    }),
    [quantity, currentVariant.id, shippingInfo, voucherCode],
  )

  const payWithBalance = React.useCallback(() => {
    executeAsync(checkoutInput).then((x: any) => {
      if (
        x?.serverError?.message?.includes('Số dư không đủ') ||
        x?.serverError === 'Số dư không đủ'
      ) {
        fetchMe()
        setShortfallOpen(true)
        return
      }
      if (!x?.data?.order) return
      router.push(Routes.order(x.data.order.id))
    })
  }, [executeAsync, checkoutInput, fetchMe, router])

  const checkout = React.useCallback(() => {
    // Form chưa điền đủ: cuộn tới form và focus ô đầu tiên
    if (!isFormValid) {
      const formEl = document.getElementById('shipping-form')
      if (formEl) {
        formEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
        const firstInput = formEl.querySelector<HTMLElement>(
          'input:not([type=hidden]), textarea, select, button[role=combobox]',
        )
        window.setTimeout(() => firstInput?.focus({ preventScroll: true }), 400)
      }
      // Mobile: nút trên đã ghi "Nhập thông tin đơn hàng" nên chỉ cuộn, không cần cảnh báo
      const isDesktop = window.matchMedia('(min-width: 1024px)').matches
      if (inForm || isDesktop) {
        toast.warn('Vui lòng điền đầy đủ thông tin đơn hàng trước khi thanh toán')
      }
      return
    }

    // Nếu số dư không đủ: đề xuất thanh toán phần thiếu qua PayOS
    trackFunnelEvent('checkout_clicked', {
      product_id: product.id,
      variant_id: currentVariant.id,
      quantity,
      total_price: totalPrice,
      voucher_code: voucherCode || undefined,
      needs_topup: missingAmount > 0,
    })

    if (missingAmount > 0) {
      setShortfallOpen(true)
      return
    }

    payWithBalance()
  }, [inForm, isFormValid, missingAmount, payWithBalance, product.id, currentVariant.id, quantity, totalPrice, voucherCode])

  const payNow = React.useCallback(() => {
    // Open the tab inside the click handler: opening it after the server responds gets popup-blocked
    const payTab = window.open('', '_blank')
    if (payTab) {
      payTab.opener = null
      payTab.document.title = 'Đang mở trang thanh toán…'
      payTab.document.body.textContent = 'Đang mở trang thanh toán…'
    }

    executePayos(checkoutInput).then((x: any) => {
      const data = x?.data
      if (!data?.checkoutUrl) payTab?.close()
      if (!data) return
      if (data.payWithBalance) {
        setShortfallOpen(false)
        fetchMe()
        payWithBalance()
        return
      }
      if (!data.checkoutUrl) return

      trackFunnelEvent('payos_qr_opened', {
        source: 'shortfall_checkout',
        amount: missingAmount,
        order_code: data.orderCode,
        product_id: product.id,
        variant_id: currentVariant.id,
      })

      if (payTab && !payTab.closed) {
        payTab.location.href = data.checkoutUrl
        // This tab follows the payment and moves on to the order once the webhook lands
        router.push(Routes.payosCheckout(data.orderCode))
      } else {
        // Popup blocked: pay in this tab, PayOS returns to the same status page
        window.location.href = data.checkoutUrl
      }
    })
  }, [executePayos, checkoutInput, fetchMe, payWithBalance, router, missingAmount, product.id, currentVariant.id])

  const openRecharge = React.useCallback(() => {
    setShortfallOpen(false)
    setRechargeOpen(true)
  }, [])

  return (
    <>
      <button
        className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-4 rounded-xl font-bold shadow-lg shadow-primary/20 transition-all active:scale-[0.98] disabled:opacity-50 flex justify-center items-center"
        disabled={isExecuting}
        onClick={checkout}
      >
        {isExecuting && <Loader2 className="animate-spin mr-2" />}
        {!inForm && !isFormValid ? (
          <>
            {/* Mobile: dẫn người dùng xuống form. Desktop: giữ nút Thanh toán (báo lỗi khi bấm) */}
            <span className="lg:hidden inline-flex items-center gap-2">
              Nhập thông tin đơn hàng
              <ArrowDown className="size-4" aria-hidden="true" />
            </span>
            <span className="max-lg:hidden">Thanh toán</span>
          </>
        ) : (
          'Thanh toán'
        )}
      </button>
      <InsufficientBalanceDialog
        open={shortfallOpen}
        onOpenChange={setShortfallOpen}
        totalPrice={totalPrice}
        balance={userBalance}
        isPaying={isPayosExecuting}
        onPayNow={payNow}
        onRecharge={openRecharge}
      />
      <RechargeDialog
        open={rechargeOpen}
        onOpenChange={handleRechargeOpenChange}
        defaultAmount={missingAmount >= 2000 ? missingAmount : undefined}
      />
    </>
  )
})

function CheckoutButton({ inForm }: { inForm?: boolean }) {
  return <MemoizedCheckoutButton inForm={inForm} />
}

const SAVED_VOUCHER_STORAGE_KEY = 'sgz_saved_voucher'
const SAVED_VOUCHER_TTL_MS = 7 * 24 * 60 * 60 * 1000

// Voucher code input component
function VoucherInput() {
  const voucherCode = useProductPageContext((state) => state.voucherCode)
  const setVoucherCode = useProductPageContext((state) => state.setVoucherCode)
  const setAppliedVoucherDiscount = useProductPageContext(
    (state) => state.setAppliedVoucherDiscount,
  )
  const product = useProductPageContext((state) => state.product)
  const calc = useProductPageContext((state) => state.calc)
  const currentVariant = useProductPageContext((state) => state.currentVariant)
  const { executeAsync, isExecuting } = useActionWarper(validateVoucherAction)
  const [_error, setError] = React.useState<string | null>(null)
  const [applied, setApplied] = React.useState(false)
  const pendingAutoApplyRef = React.useRef(false)
  const appliedContextRef = React.useRef<{ variantId: number; totalPrice: number } | null>(null)
  const hasCheckedUrlVoucherRef = React.useRef(false)

  const handleApply = React.useCallback(
    async (codeOverride?: string) => {
      const code = codeOverride || voucherCode
      if (!code.trim()) return
      setError(null)
      const result = await executeAsync({
        voucherCode: code.trim(),
        totalPrice: calc.totalPrice,
        productVariantId: currentVariant.id,
      })
      if (result?.data) {
        setAppliedVoucherDiscount(result.data.discountAmount)
        setApplied(true)
        appliedContextRef.current = {
          variantId: currentVariant.id,
          totalPrice: calc.totalPrice,
        }
        trackFunnelEvent('voucher_applied', {
          code: code.trim().toUpperCase(),
          discount_amount: result.data.discountAmount,
          product_id: product.id,
          variant_id: currentVariant.id,
          total_price: calc.totalPrice,
        })
      } else {
        setAppliedVoucherDiscount(0)
        setApplied(false)
        appliedContextRef.current = null
      }
    },
    [voucherCode, calc.totalPrice, currentVariant.id, product.id, executeAsync, setAppliedVoucherDiscount],
  )

  // Capture ?voucher= or ?ref= from URL (persisted 7 days) and auto-apply once
  React.useEffect(() => {
    if (hasCheckedUrlVoucherRef.current || typeof window === 'undefined') return
    hasCheckedUrlVoucherRef.current = true

    try {
      const params = new URLSearchParams(window.location.search)
      const urlCode = (params.get('voucher') || params.get('ref') || '').trim().toUpperCase()
      if (urlCode) {
        window.localStorage.setItem(
          SAVED_VOUCHER_STORAGE_KEY,
          JSON.stringify({ code: urlCode, expiresAt: Date.now() + SAVED_VOUCHER_TTL_MS }),
        )
        setVoucherCode(urlCode)
        pendingAutoApplyRef.current = true
        return
      }

      const rawSaved = window.localStorage.getItem(SAVED_VOUCHER_STORAGE_KEY)
      if (rawSaved) {
        const parsed = JSON.parse(rawSaved) as { code?: string; expiresAt?: number }
        if (parsed.code && parsed.expiresAt && Date.now() < parsed.expiresAt) {
          setVoucherCode(parsed.code)
          pendingAutoApplyRef.current = true
        } else {
          window.localStorage.removeItem(SAVED_VOUCHER_STORAGE_KEY)
        }
      }
    } catch {
      // Ignore storage access errors in restricted WebViews
    }
  }, [setVoucherCode])

  // Auto-apply when voucher code is set from slideshow or URL/storage
  React.useEffect(() => {
    if (pendingAutoApplyRef.current && voucherCode.trim()) {
      pendingAutoApplyRef.current = false
      handleApply(voucherCode)
    }
  }, [voucherCode, handleApply])

  // Re-validate applied voucher whenever variant or quantity (totalPrice) changes
  React.useEffect(() => {
    if (!applied || !voucherCode.trim() || !appliedContextRef.current) return
    const { variantId, totalPrice } = appliedContextRef.current
    if (variantId === currentVariant.id && totalPrice === calc.totalPrice) return

    let cancelled = false
    validateVoucherAction({
      voucherCode: voucherCode.trim(),
      totalPrice: calc.totalPrice,
      productVariantId: currentVariant.id,
    }).then((result) => {
      if (cancelled) return
      if (result?.data) {
        setAppliedVoucherDiscount(result.data.discountAmount)
        appliedContextRef.current = {
          variantId: currentVariant.id,
          totalPrice: calc.totalPrice,
        }
      } else {
        setAppliedVoucherDiscount(0)
        setApplied(false)
        appliedContextRef.current = null
      }
    })

    return () => {
      cancelled = true
    }
  }, [applied, voucherCode, currentVariant.id, calc.totalPrice, setAppliedVoucherDiscount])

  const handleClear = React.useCallback(() => {
    setVoucherCode('')
    setAppliedVoucherDiscount(0)
    setApplied(false)
    appliedContextRef.current = null
    setError(null)
    try {
      window.localStorage.removeItem(SAVED_VOUCHER_STORAGE_KEY)
    } catch {
      // Ignore storage access errors
    }
  }, [setVoucherCode, setAppliedVoucherDiscount])

  // Expose auto-apply trigger via a callback that slideshow can use
  const handleAutoApply = React.useCallback((code: string) => {
    if (applied) {
      // Clear current voucher first
      setAppliedVoucherDiscount(0)
      setApplied(false)
      setError(null)
    }
    setVoucherCode(code)
    pendingAutoApplyRef.current = true
  }, [applied, setVoucherCode, setAppliedVoucherDiscount])

  return (
    <div className="space-y-1.5 w-full">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Voucher</label>
      <div className="flex gap-2">
        <Input
          placeholder="Nhập mã voucher"
          value={voucherCode}
          onChange={(e) => {
            setVoucherCode(e.target.value)
            if (applied) {
              setApplied(false)
              setAppliedVoucherDiscount(0)
            }
          }}
          className="flex-1 bg-surface-inset border-border rounded-lg text-sm text-foreground focus:ring-ring focus:border-primary py-2 h-[42px]"
          disabled={applied}
        />
        {applied ? (
          <button
            className="px-4 py-2 bg-secondary hover:bg-surface-hover text-foreground rounded-lg text-xs font-bold transition-colors h-[42px]"
            onClick={handleClear}
          >
            Huỷ
          </button>
        ) : (
          <button
            className="px-4 py-2 bg-secondary hover:bg-surface-hover text-foreground rounded-lg text-xs font-bold transition-colors h-[42px] disabled:opacity-50 flex items-center justify-center"
            onClick={() => handleApply()}
            disabled={isExecuting || !voucherCode.trim()}
          >
            {isExecuting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Áp dụng'}
          </button>
        )}
      </div>
      {_error && <p className="text-xs text-red-500 mt-1">{_error}</p>}
      <VoucherSlideshow onApply={handleAutoApply} />
    </div>
  )
}

// Scarcity text helper for voucher expiration
function getExpirationDisplay(expirationDate: string): { text: string; className: string } {
  const now = new Date()
  const expiry = new Date(expirationDate)
  const diffMs = expiry.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays <= 0) {
    return { text: 'Hết hạn hôm nay', className: 'text-error font-semibold' }
  }
  if (diffDays === 1) {
    return { text: 'Còn vài giờ', className: 'text-error font-semibold' }
  }
  if (diffDays <= 3) {
    return { text: `Còn ${diffDays} ngày`, className: 'text-warning font-medium' }
  }
  if (diffDays <= 7) {
    return { text: `Còn ${diffDays} ngày`, className: 'text-gold' }
  }
  const d = expiry.getDate().toString().padStart(2, '0')
  const m = (expiry.getMonth() + 1).toString().padStart(2, '0')
  return { text: `HSD: ${d}/${m}`, className: 'text-muted-foreground' }
}

// Format voucher discount value for display
function formatVoucherDiscount(voucher: AvailableVoucher): string {
  if (voucher.discountType === 'percentage') {
    return `-${voucher.discountValue}%`
  }
  return `-${formatPrice(voucher.discountValue)}`
}

// Voucher slideshow component
function VoucherSlideshow({ onApply }: { onApply: (code: string) => void }) {
  const product = useProductPageContext((state) => state.product)
  const currentVariant = useProductPageContext((state) => state.currentVariant)
  const [vouchers, setVouchers] = React.useState<AvailableVoucher[]>([])
  const [loading, setLoading] = React.useState(true)
  const { executeAsync } = useActionWarper(getAvailableVouchersAction)

  const [itemsPerPage, setItemsPerPage] = React.useState(2)
  const [currentPage, setCurrentPage] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    executeAsync({
      productId: product.id,
      productVariantId: currentVariant?.id,
    }).then((result: any) => {
      if (!cancelled && result?.data) {
        setVouchers(result.data)
      }
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id, currentVariant?.id])

  React.useEffect(() => {
    const handleResize = () => {
      // 1 item on mobile, 2 items on pc/tablet
      setItemsPerPage(window.innerWidth < 768 ? 1 : 2)
    }
    
    // Set initial
    handleResize()

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const totalPages = Math.ceil(vouchers.length / itemsPerPage)
  
  // reset page if resize makes current page out of bounds
  React.useEffect(() => {
    if (currentPage >= totalPages && totalPages > 0) {
       setCurrentPage(Math.max(0, totalPages - 1))
    }
  }, [totalPages, currentPage])

  const handlePrev = React.useCallback(() => {
    setCurrentPage((prev) => (prev - 1 + totalPages) % totalPages)
  }, [totalPages])

  const handleNext = React.useCallback(() => {
    setCurrentPage((prev) => (prev + 1) % totalPages)
  }, [totalPages])

  // To support swipe on mobile without triggering re-renders on every pixel move
  const touchStartX = React.useRef<number | null>(null)
  const touchEndX = React.useRef<number | null>(null)

  if (loading || vouchers.length === 0) return null

  const pages = []
  for (let i = 0; i < vouchers.length; i += itemsPerPage) {
    pages.push(vouchers.slice(i, i + itemsPerPage))
  }

  const minSwipeDistance = 50

  const onTouchStart = (e: React.TouchEvent) => {
    touchEndX.current = null
    const touch = e.targetTouches?.[0] || e.touches?.[0]
    if (touch) {
      touchStartX.current = touch.clientX
    }
  }

  const onTouchMove = (e: React.TouchEvent) => {
    const touch = e.targetTouches?.[0] || e.touches?.[0]
    if (touch) {
      touchEndX.current = touch.clientX
    }
  }

  const onTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return
    const distance = touchStartX.current - touchEndX.current
    const isLeftSwipe = distance > minSwipeDistance
    const isRightSwipe = distance < -minSwipeDistance

    if (isLeftSwipe) {
      handleNext()
    } else if (isRightSwipe) {
      handlePrev()
    }
    
    touchStartX.current = null
    touchEndX.current = null
  }

  return (
    <div className="mt-3 relative group w-full">
      <div 
        className="overflow-hidden w-full"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div
          className="flex transition-transform duration-500 ease-in-out"
          style={{ transform: `translateX(-${currentPage * 100}%)` }}
        >
          {pages.map((pageVouchers, pageIndex) => (
            <div key={pageIndex} className="w-full shrink-0">
              <div 
                className={cn(
                  "grid gap-3", 
                  itemsPerPage === 1 ? "grid-cols-1" : "grid-cols-2"
                )}
              >
                {pageVouchers.map((voucher) => (
                  <div
                    key={voucher.code}
                    className="holiday-voucher-ticket rounded-xl p-3 flex flex-col justify-between gap-3 hover:border-primary/50 transition-colors h-full"
                  >
                    <div className="flex flex-col gap-1.5">
                      {/* Voucher code */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Tag className="w-3.5 h-3.5 text-primary-text shrink-0" />
                          <span className="text-sm font-bold text-foreground tracking-wide truncate font-mono">
                            {voucher.code}
                          </span>
                        </div>
                        <span className="text-sm font-bold text-primary-text tabular-nums shrink-0">
                          {formatVoucherDiscount(voucher)}
                        </span>
                      </div>

                      {/* Optional info */}
                      {(voucher.remainingUses !== null || voucher.expirationDate) && (
                        <div className="flex flex-col gap-1 mt-1">
                          {voucher.remainingUses !== null && (
                            <span className="text-xs text-muted-foreground tabular-nums">
                              Còn {voucher.remainingUses} lượt
                            </span>
                          )}
                          {voucher.expirationDate && (
                            <span className={cn('text-xs flex items-center gap-1', getExpirationDisplay(voucher.expirationDate).className)}>
                              <Clock className="w-3 h-3" />
                              {getExpirationDisplay(voucher.expirationDate).text}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Apply button */}
                    <button
                      onClick={() => onApply(voucher.code)}
                      className="w-full text-xs font-bold py-2 rounded-lg bg-primary/15 text-primary-text hover:bg-primary/25 transition-colors border border-primary/25 mt-1"
                    >
                      Áp dụng
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center mt-4 gap-4">
          <button
            onClick={handlePrev}
            aria-label="Voucher trước"
            className="w-8 h-8 rounded-full bg-card border border-border hover:bg-primary hover:border-primary flex items-center justify-center text-foreground hover:text-primary-foreground transition-colors shadow-sm"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <div className="flex justify-center gap-1.5">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentPage(i)}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300',
                  currentPage === i ? 'w-6 bg-primary' : 'w-1.5 bg-muted-foreground/40 hover:bg-muted-foreground',
                )}
                aria-label={`Chuyển đến trang ${i + 1}`}
              />
            ))}
          </div>

          <button
            onClick={handleNext}
            aria-label="Voucher tiếp theo"
            className="w-8 h-8 rounded-full bg-card border border-border hover:bg-primary hover:border-primary flex items-center justify-center text-foreground hover:text-primary-foreground transition-colors shadow-sm"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  )
}

// Memoized checkout component
const MemoizedCheckout = React.memo(
  function CheckoutInner({ className }: { className?: string }) {
    const user = useAuth().user
    const product = useProductPageContext((state) => state.product)
    const variants = product.variants as ProductVariant[]
    const currentVariant = useProductPageContext((state) => state.currentVariant)
    const setCurrentVariant = useProductPageContext((state) => state.setCurrentVariant)
    const quantity = useProductPageContext((state) => state.quantity)
    const incQuantity = useProductPageContext((state) => state.incQuantity)
    const decQuantity = useProductPageContext((state) => state.decQuantity)
    const setQuantity = useProductPageContext((state) => state.setQuantity)
    const calc = useProductPageContext((state) => state.calc)
    const [editingQuantity, setEditingQuantity] = useState<number | undefined>(undefined)

    const handleQuantityChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
      const value = parseInt(e.target.value, 10)
      if (!isNaN(value)) {
        setEditingQuantity(value)
      }
    }, [])

    const handleQuantityBlur = React.useCallback(
      (e: React.FocusEvent<HTMLInputElement>) => {
        const parsedValue = Math.min(
          Math.max(parseInt(e.target.value, 10) || currentVariant.min, currentVariant.min),
          currentVariant.max,
        )
        setQuantity(parsedValue)
        setEditingQuantity(undefined)
      },
      [currentVariant.max, currentVariant.min, setQuantity],
    )

    const appliedVoucherDiscount = useProductPageContext((state) => state.appliedVoucherDiscount)
    const finalPrice = Math.max(0, calc.totalPrice - appliedVoucherDiscount)

    const productTitle = currentVariant?.name || product.name
    const discountPercentage =
      calc.totalOriginalPrice > 0
        ? ((calc.totalDiscountPrice / calc.totalOriginalPrice) * 100).toFixed(0)
        : 0

    return (
      <div
        id="checkout"
        style={{ scrollMarginTop: '100px' }}
        className={cn('bg-card border border-border rounded-2xl p-6 shadow-xl', className)}
      >
        <h1 className="text-xl font-bold text-foreground mb-2 leading-tight">{productTitle}</h1>

        <div className="flex items-center gap-3 mb-6 tabular-nums">
          <span className="text-2xl font-bold text-primary-text">
            {formatPrice(finalPrice, 'VND')}
          </span>
          {calc.totalDiscountPrice > 0 && (
            <>
              <span className="text-sm text-muted-foreground line-through">
                {formatPrice(calc.totalOriginalPrice, 'VND')}
              </span>
              <span className="product-discount-badge text-xs font-bold px-2 py-0.5 rounded">
                -{discountPercentage}%
              </span>
            </>
          )}
        </div>

        <div className="space-y-4">
          <div
            className={cn(
              'grid gap-3 w-full',
              variants?.length > 0 && currentVariant.max > 1
                ? 'grid-cols-[minmax(0,1fr)_112px]'
                : 'grid-cols-1',
            )}
          >
            {variants?.length > 0 && (
              <div className="space-y-1.5 min-w-0">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block whitespace-nowrap">
                  Phiên bản
                </label>
                <Select
                  value={String(currentVariant.id)}
                  onValueChange={(val) => {
                    const selected = variants.find((v) => String(v.id) === val)
                    if (selected) {
                      setCurrentVariant(selected)
                    }
                  }}
                >
                  <SelectTrigger className="w-full bg-surface-inset border-border rounded-lg text-sm text-foreground focus:ring-ring focus:border-primary h-[42px]">
                    <SelectValue placeholder="Chọn phiên bản" />
                  </SelectTrigger>
                  <SelectContent>
                    {variants.map((v) => (
                      <SelectItem key={v.id} value={String(v.id)}>
                        {v.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {currentVariant.max > 1 && (
              <div
                className={cn('space-y-1.5', variants?.length > 0 && 'min-w-[112px]')}
              >
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block whitespace-nowrap text-center">
                  Số lượng
                </label>
                <div className="flex items-center justify-between bg-surface-inset border border-border rounded-lg p-1 w-full h-[42px] focus-within:ring-2 focus-within:ring-ring">
                  <button
                    id={`decrement-quantity`}
                    disabled={quantity <= currentVariant.min}
                    type="button"
                    aria-label="Giảm số lượng"
                    className="w-7 h-7 flex shrink-0 items-center justify-center hover:bg-surface-hover rounded text-foreground disabled:opacity-50"
                    onClick={() => decQuantity()}
                  >
                    <MinusIcon className="size-3" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    aria-label="Số lượng"
                    className="w-full min-w-[2.25rem] px-1 text-sm font-bold text-center text-foreground tabular-nums bg-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus:outline-none"
                    value={editingQuantity !== undefined ? editingQuantity : quantity}
                    onFocus={() => setEditingQuantity(quantity)}
                    onChange={handleQuantityChange}
                    onBlur={handleQuantityBlur}
                  />
                  <button
                    id={`increment-quantity`}
                    disabled={quantity >= currentVariant.max}
                    type="button"
                    aria-label="Tăng số lượng"
                    className="w-7 h-7 flex shrink-0 items-center justify-center hover:bg-surface-hover rounded text-foreground disabled:opacity-50"
                    onClick={() => incQuantity()}
                  >
                    <PlusIcon className="size-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <ImportantNotice />

          {currentVariant.status !== 'STOPPED' && <VoucherInput />}

          <div className="pt-6 border-t border-border flex items-center justify-between flex-wrap gap-2">
            <span className="text-sm font-medium text-muted-foreground">Tổng thanh toán:</span>
            <div className="flex flex-col items-end gap-1 text-right tabular-nums">
              {appliedVoucherDiscount > 0 && currentVariant.status !== 'STOPPED' && (
                <span className="text-sm text-success">
                  Khuyến mãi: -{formatPrice(appliedVoucherDiscount, 'VND')}
                </span>
              )}
              <span className="text-xl font-bold text-foreground">{formatPrice(currentVariant.status === 'STOPPED' ? calc.totalPrice : finalPrice, 'VND')}</span>
            </div>
          </div>

          {currentVariant.status === 'STOPPED' && (
            <div className="bg-orange-500/10 border border-orange-500/20 p-4 rounded-xl flex flex-col gap-3 mt-4">
              <div className="flex items-center gap-2 text-warning">
                <TriangleAlert className="h-5 w-5 shrink-0" />
                <span className="font-bold text-sm">Sản phẩm hiện đang hết hàng</span>
              </div>
              <p className="text-foreground/85 text-xs leading-relaxed">
                Nhắn Fanpage để kiểm tra giá và lịch có hàng lại.
              </p>
              <a
                href="https://www.facebook.com/subgamezoneoffical"
                target="_blank"
                rel="noreferrer"
                onClick={() =>
                  trackFunnelEvent('support_clicked', {
                    channel: 'facebook',
                    location: 'out_of_stock',
                  })
                }
                className="mt-1 flex items-center justify-center gap-2 bg-[#1877F2] hover:bg-[#166FE5] text-white py-2.5 px-4 rounded-lg font-semibold transition-colors w-full text-sm"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                Liên hệ Fanpage
              </a>
            </div>
          )}

          {currentVariant.status === 'ORDER' && workingTime}
          {currentVariant.status === 'AVAILABLE' && instantDelivery}
          {currentVariant.status === 'STOPPED' ? (
            <button disabled className="w-full bg-secondary text-muted-foreground py-4 flex justify-center items-center rounded-xl font-bold cursor-not-allowed mt-2">
              Hết hàng
            </button>
          ) : user ? (
            <CheckoutButton />
          ) : (
            <AuthDialog>
              <button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-4 flex justify-center items-center rounded-xl font-bold shadow-lg shadow-primary/20 transition-all active:scale-[0.98]">
                Đăng nhập để thanh toán
              </button>
            </AuthDialog>
          )}
        </div>
      </div>
    )
  },
)

function Checkout({ className }: { className?: string }) {
  return <MemoizedCheckout className={className} />
}

function ProductRelated({ className }: { className?: string }) {
  const product = useProductPageContext((state) => state.product)
  const relatedProducts = useMemo(() => {
    if (!product.relatedProducts) return []
    if (product.relatedProducts.length === 0) return []
    if (typeof product.relatedProducts[0] !== 'object') return []
    return product.relatedProducts as Product[]
  }, [product])

  const [currentPage, setCurrentPage] = useState(0)
  const itemsPerPage = 4
  const totalPages = Math.ceil(relatedProducts.length / itemsPerPage)

  const handlePrev = React.useCallback(() => {
    if (totalPages === 0) return
    setCurrentPage((prev) => (prev - 1 + totalPages) % totalPages)
  }, [totalPages])

  const handleNext = React.useCallback(() => {
    if (totalPages === 0) return
    setCurrentPage((prev) => (prev + 1) % totalPages)
  }, [totalPages])

  if (relatedProducts.length <= 0) return null

  const pages = []
  for (let i = 0; i < relatedProducts.length; i += itemsPerPage) {
    pages.push(relatedProducts.slice(i, i + itemsPerPage))
  }

  return (
    <section className={cn('pt-4', className)}>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Sản phẩm liên quan
        </h2>
        {totalPages > 1 && (
          <div className="items-center gap-2 hidden md:flex">
            <button
              onClick={handlePrev}
              aria-label="Trang trước"
              className="w-8 h-8 rounded-full bg-card border border-border hover:bg-primary hover:border-primary flex items-center justify-center text-foreground hover:text-primary-foreground transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleNext}
              aria-label="Trang sau"
              className="w-8 h-8 rounded-full bg-card border border-border hover:bg-primary hover:border-primary flex items-center justify-center text-foreground hover:text-primary-foreground transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      <div className="relative w-full group">
        <div className="overflow-hidden">
          <div
            className="flex transition-transform duration-500 ease-in-out"
            style={{ transform: `translateX(-${currentPage * 100}%)` }}
          >
            {pages.map((pageProducts, pageIndex) => (
              <div key={pageIndex} className="w-full shrink-0">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                  {pageProducts.map((relatedProduct) => (
                    <ProductCard key={relatedProduct.id} product={relatedProduct} compact />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {totalPages > 1 && (
          <div className="flex justify-center mt-6 gap-2">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentPage(i)}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300',
                  currentPage === i ? 'w-6 bg-primary' : 'w-1.5 bg-muted-foreground/40 hover:bg-muted-foreground',
                )}
                aria-label={`Chuyển đến trang ${i + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

// Important Notice Component
const ImportantNotice = React.memo(function ImportantNotice({ className }: { className?: string }) {
  const important = useProductPageContext((state) => state.currentVariant.important)

  const isImportantEmpty = React.useMemo(() => {
    if (!important) return true
    if (typeof important === 'object' && 'root' in important) {
      const root = (important as any).root
      if (!root?.children?.length) return true
      // Check if all children (paragraphs) are empty
      const hasContent = root.children.some((child: any) => {
        if (child.children?.length > 0) return true
        if (typeof child.text === 'string' && child.text.trim() !== '') return true
        return false
      })
      return !hasContent
    }
    return !hasText(important)
  }, [important])

  if (isImportantEmpty) return null

  return (
    <section className={cn('bg-red-500/10 border border-red-500/20 rounded-2xl p-4', className)}>
      <div className="space-y-3 text-red-200/80 leading-relaxed text-sm">
        <RichText className="text-sm" data={important as any} overrideClassName></RichText>
      </div>
    </section>
  )
})

// Product Description Component
const ProductDescription = React.memo(function ProductDescription() {
  const productDescription = useProductPageContext((state) => state.product.description)
  const variantDescription = useProductPageContext((state) => state.currentVariant.description)

  const description = useMemo(() => {
    return hasText(variantDescription) ? variantDescription : productDescription
  }, [variantDescription, productDescription])

  const contentRef = React.useRef<HTMLDivElement>(null)
  const [isExpanded, setIsExpanded] = React.useState(false)
  const [isLongContent, setIsLongContent] = React.useState(false)

  React.useEffect(() => {
    const checkHeight = () => {
      if (contentRef.current && contentRef.current.scrollHeight > 320) {
        setIsLongContent(true)
      } else {
        setIsLongContent(false)
        setIsExpanded(true) // Expand implicitly so it doesn't clip if slightly over
      }
    }

    checkHeight()
    const timeout = setTimeout(checkHeight, 500)
    return () => clearTimeout(timeout)
  }, [description])

  if (!hasText(description)) return null

  return (
    <section
      className="bg-card border border-border rounded-2xl p-6 md:p-8"
      id="product-details"
    >
      <h2 className="text-xl font-bold text-foreground mb-6">
        Mô tả sản phẩm
      </h2>
      <div
        ref={contentRef}
        className={cn(
          'relative transition-all duration-500 ease-in-out',
          !isExpanded && isLongContent ? 'max-h-[300px] overflow-hidden' : '',
        )}
      >
        <div className="space-y-4 text-foreground/90 leading-relaxed text-sm md:text-base">
          <RichText className="text-sm" data={description as any} enableGutter={false}></RichText>
        </div>

        {!isExpanded && isLongContent && (
          <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-card to-transparent pointer-events-none" />
        )}
      </div>

      {isLongContent && (
        <div className="mt-6 flex justify-center">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-primary-text hover:text-foreground transition-colors text-sm font-semibold py-2 px-6 rounded-full border border-primary/40 hover:bg-primary/15 flex items-center justify-center min-w-[140px]"
          >
            {isExpanded ? 'Thu gọn' : 'Hiển thị thêm'}
          </button>
        </div>
      )}
    </section>
  )
})

// Product Form Component
const ProductForm = React.memo(
  function ProductForm() {
    const form = useProductPageContext((state) => state.currentVariant?.form) as Form | null
    const status = useProductPageContext((state) => state.currentVariant?.status)

    if (!form || status === 'STOPPED') return null

    return <ShippingForm form={form} />
  },
)



const VariantPricingTable = React.memo(function VariantPricingTable() {
  const product = useProductPageContext((state) => state.product)
  const currentVariant = useProductPageContext((state) => state.currentVariant)
  const setCurrentVariant = useProductPageContext((state) => state.setCurrentVariant)

  const variants = useMemo(
    () =>
      ((product.variants || []) as ProductVariant[]).filter(
        (v) => v && typeof v === 'object' && v.status !== 'PRIVATE',
      ),
    [product.variants],
  )

  if (variants.length === 0) return null

  return (
    <section
      id="variant-pricing"
      aria-labelledby="variant-pricing-heading"
      className="bg-card border border-border rounded-2xl p-6"
    >
      <h2 id="variant-pricing-heading" className="text-lg font-bold text-foreground mb-4">
        Bảng giá các phiên bản ({variants.length})
      </h2>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-inset text-muted-foreground text-xs uppercase tracking-wide">
            <tr>
              <th className="px-4 py-3 font-semibold">Phiên bản</th>
              <th className="px-4 py-3 font-semibold">Giá bán</th>
              <th className="px-4 py-3 font-semibold">Tình trạng</th>
              <th className="px-4 py-3 font-semibold text-right">Chọn gói</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {variants.map((variant) => {
              const isSelected = currentVariant?.id === variant.id
              const discount = Math.round(
                calculateDiscountPercentage(variant.originalPrice, variant.price),
              )
              const statusText =
                variant.status === 'AVAILABLE'
                  ? 'Có sẵn · Giao tự động 24/7'
                  : variant.status === 'ORDER'
                    ? 'Đặt trước · 09:30 - 23:00'
                    : 'Hết hàng'

              return (
                <tr
                  key={variant.id}
                  className={cn(
                    'transition-colors',
                    isSelected ? 'bg-primary/15' : 'hover:bg-surface-hover/50',
                  )}
                >
                  <td className="px-4 py-3 font-medium text-foreground">{variant.name}</td>
                  <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                    <span className="font-bold text-primary-text">
                      {formatPrice(variant.price, 'VND')}
                    </span>
                    {discount > 0 && (
                      <span className="ml-2 text-xs text-muted-foreground line-through">
                        {formatPrice(variant.originalPrice, 'VND')}
                      </span>
                    )}
                    {discount > 0 && (
                      <span className="product-discount-badge ml-2 rounded px-1.5 py-0.5 text-[11px] font-bold">
                        -{discount}%
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                    {statusText}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentVariant(variant)
                        document.getElementById('checkout')?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'nearest',
                        })
                      }}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                        isSelected
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-foreground hover:bg-surface-hover',
                      )}
                    >
                      {isSelected ? 'Đang chọn' : 'Chọn'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
})

const ProductRecentlyViewed = React.memo(function ProductRecentlyViewed() {
  const product = useProductPageContext((state) => state.product)
  const productId = product.id

  // Record recently viewed and track product_viewed funnel event once per product
  useEffect(() => {
    addRecentlyViewed(productId)
    trackFunnelEvent('product_viewed', {
      product_id: product.id,
      product_slug: product.slug,
      product_name: product.name,
      min_price: product.minPrice,
      max_price: product.maxPrice,
      max_discount: product.maxDiscount,
    })
  }, [productId, product.id, product.slug, product.name, product.minPrice, product.maxPrice, product.maxDiscount])

  return <RecentlyViewed excludeId={productId} limit={4} className="mt-8" />
})

// Memoized Screen component
const MemoizedScreen = React.memo(function ScreenInner() {
  return (
    <main className="max-w-[1440px] px-6 lg:px-12 mx-auto py-8">
      <div className="flex flex-col lg:grid lg:grid-cols-[1fr_400px] gap-8">
        <div className="order-1 lg:col-start-1 lg:row-start-1">
          <Head />
        </div>

        <aside
          className="order-2 lg:col-start-2 lg:row-start-1 lg:row-span-2 space-y-6 w-full lg:w-[400px] lg:order-none"
          data-purpose="checkout-sidebar"
        >
          <div className="space-y-6 lg:sticky lg:top-24">
            <Checkout />
            <ProductForm />
          </div>
        </aside>

        <div
          className="order-3 lg:col-start-1 lg:row-start-2 space-y-8 lg:order-none"
          data-purpose="content-left"
        >
          <VariantPricingTable />
          <ProductDescription />
          <ProductRelated className="mt-8" />
          <ProductRecentlyViewed />
        </div>
      </div>
    </main>
  )
})

function Screen() {
  return <MemoizedScreen />
}

const PageClient = ({ product }: { product: Product }) => {
  return (
    <ProductPageProvider product={product}>
      <Screen />
    </ProductPageProvider>
  )
}

export default PageClient
