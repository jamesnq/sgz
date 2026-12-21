import {
  form_submissions,
  orders,
  product_variant_supplies,
  product_variants,
  products,
  transactions,
  users,
  vouchers,
} from '@/payload-generated-schema'
import type { Form } from '@/payload-types'
import { discordWebhook, sendNewOrderStaffNotification } from '@/services/novu.service'
import { autoProcessOrder } from '@/services/orderProcessing'
import { PartnerError, partnerTotal, validatePartnerFields } from '@/services/partner'
import { formatPrice } from '@/utilities/formatPrice'
import { normalizeFormSubmissionData } from '@/utilities/formSubmission'
import { checkRateLimit, RATE_LIMITS } from '@/utilities/rateLimit'
import { ServerNotification } from '@/utilities/safe-action'
import {
  calculateVoucherDiscount,
  validateVoucher,
  validateVoucherScope,
} from '@/utilities/voucher'
import payloadConfig from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { and, eq } from '@payloadcms/db-postgres/drizzle'
import { after } from 'next/server'
import { getPayload, type Payload } from 'payload'

export type CheckoutInput = {
  productVariantId: number
  quantity: number
  shippingFields?: unknown
  voucherCode?: string
}

export type CheckoutUser = {
  id: number
  email?: string | null
}

/**
 * Loads the variant and validates everything that does not need the DB transaction:
 * availability, quantity limits and the shipping form. Throws ServerNotification.
 */
const loadCheckoutVariant = async (
  payload: Payload,
  { productVariantId, quantity, shippingFields }: CheckoutInput,
  isPartner = false,
) => {
  const pv = await payload.findByID({
    collection: 'product-variants',
    id: productVariantId,
    depth: 1,
    select: {
      id: true,
      price: true,
      originalPrice: true,
      status: true,
      min: true,
      max: true,
      form: true,
      product: true,
      metadata: true,
      name: true,
      defaultSupplier: true,
    },
  })

  if (!pv || pv.status === 'PRIVATE') {
    throw new ServerNotification('Không tìm thấy sản phẩm')
  }
  if (pv.status === 'STOPPED') {
    throw new ServerNotification('Sản phẩm đã ngừng bán')
  }
  if (pv.min && quantity < pv.min) {
    throw new ServerNotification(`Số lượng mua tối thiểu là ${pv.min}`)
  }
  if (pv.max && quantity > pv.max) {
    throw new ServerNotification(`Số lượng mua tối đa là ${pv.max}`)
  }
  if (pv.form && !shippingFields) {
    throw new ServerNotification('Vui lòng cung cấp thông tin giao hàng')
  }

  let formSubmissionInput:
    | {
        formId: number
        submissionData: Record<string, unknown>
      }
    | undefined

  if (isPartner && !pv.form) validatePartnerFields(null, shippingFields as Record<string, unknown>)
  if (pv.form) {
    const form =
      typeof pv.form === 'object'
        ? (pv.form as Form)
        : await payload.findByID({
            collection: 'forms',
            id: pv.form,
            depth: 0,
            overrideAccess: true,
          })

    if (!form || !form.fields?.length) {
      throw new ServerNotification('Vui lòng điền đầy đủ thông tin giao hàng')
    }

    if (isPartner) validatePartnerFields(form, shippingFields as Record<string, unknown>)
    formSubmissionInput = {
      formId: form.id,
      submissionData: normalizeFormSubmissionData(form, shippingFields),
    }
  }

  return { pv, formSubmissionInput }
}

/**
 * Price the checkout exactly like checkoutWithUser would, without writing anything.
 * The voucher is read without a row lock, so the final charge is re-checked at checkout.
 */
export const quoteCheckout = async ({
  input,
  user,
}: {
  input: CheckoutInput
  user: CheckoutUser
}) => {
  const payload = await getPayload({ config: payloadConfig })
  const { pv, formSubmissionInput } = await loadCheckoutVariant(payload, input)

  let totalPrice = input.quantity * pv.price

  if (input.voucherCode) {
    const { docs } = await payload.find({
      collection: 'vouchers',
      where: { code: { equals: input.voucherCode.toUpperCase().trim() } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const voucher = docs[0]
    if (!voucher) {
      throw new ServerNotification('Mã voucher không hợp lệ')
    }
    try {
      validateVoucher(voucher, totalPrice)
      validateVoucherScope(
        voucher,
        typeof pv.product === 'object' ? pv.product.id : pv.product,
        pv.id,
      )
      const affiliateId =
        voucher.affiliateUser && typeof voucher.affiliateUser === 'object'
          ? voucher.affiliateUser.id
          : voucher.affiliateUser
      if (affiliateId && affiliateId === user.id) {
        throw new Error('Bạn không thể sử dụng mã voucher affiliate của chính mình')
      }
    } catch (e) {
      throw new ServerNotification((e as Error).message)
    }
    totalPrice -= calculateVoucherDiscount(voucher, totalPrice)
  }

  const product = typeof pv.product === 'object' ? pv.product : null

  return {
    totalPrice,
    // Variant names alone ("1 tháng") are ambiguous on receipts and staff alerts
    itemName: product?.name ? `${product.name} - ${pv.name}` : pv.name,
    productSlug: product?.slug ?? null,
    // Normalized against the variant's form so the stored copy cannot grow unbounded
    shippingFields: formSubmissionInput?.submissionData,
  }
}

export const checkoutWithUser = async (
  {
    parsedInput,
    user,
  }: {
    parsedInput: CheckoutInput
    user: CheckoutUser
  },
  // Server-initiated checkouts (e.g. after a PayOS payment) were already throttled upstream
  { skipRateLimit = false, partner }: {
    skipRateLimit?: boolean
    partner?: { key: string; hash: string; discountPercent: number; expectedTotal: number }
  } = {},
) => {
  const { quantity, voucherCode } = parsedInput

  if (!skipRateLimit) {
    const rl = checkRateLimit(user.id, RATE_LIMITS.checkout)
    if (!rl.allowed) {
      throw new ServerNotification(
        `Bạn thao tác quá nhanh, vui lòng thử lại sau ${Math.ceil(rl.retryAfterMs / 1000)}s`,
      )
    }
  }

  const payload = await getPayload({ config: payloadConfig })
  const { pv, formSubmissionInput } = await loadCheckoutVariant(payload, parsedInput, !!partner)

  const subTotal = quantity * pv.originalPrice
  let totalPrice = quantity * pv.price
  if (partner) {
    if (voucherCode || typeof pv.product !== 'object' || pv.product?.status !== 'PUBLIC' ||
        !['AVAILABLE', 'ORDER'].includes(pv.status)) {
      throw new PartnerError(422, 'CHECKOUT_REJECTED')
    }
    totalPrice = partnerTotal(pv.price, quantity, partner.discountPercent)
    if (totalPrice !== partner.expectedTotal) throw new PartnerError(409, 'PRICE_CHANGED')
  }
  let totalDiscount = subTotal - totalPrice
  let voucherDiscountAmount = 0
  const db = payload.db.drizzle

  const order = await db.transaction(async (tx) => {
    // --- Voucher validation with row-level lock ---
    let voucherId: number | undefined = undefined
    let affiliateUserId: number | undefined = undefined
    let affiliateCommission = 0

    if (voucherCode) {
      // Lock the voucher row to prevent race conditions (e.g. maxUses bypass)
      const [lockedVoucher] = await tx
        .select({ id: vouchers.id })
        .from(vouchers)
        .where(eq(vouchers.code, voucherCode.toUpperCase().trim()))
        .for('update')

      if (!lockedVoucher) {
        throw new ServerNotification('Mã voucher không hợp lệ')
      }

      const { docs: fetchedVouchers } = await payload.find({
        collection: 'vouchers',
        where: { id: { equals: lockedVoucher.id } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      const voucher = fetchedVouchers[0]
      if (!voucher) {
        throw new ServerNotification('Mã voucher không hợp lệ')
      }

      try {
        validateVoucher(voucher, totalPrice)
        validateVoucherScope(
          voucher,
          typeof pv.product === 'object' ? pv.product.id : pv.product,
          pv.id,
        )

        // Prevent self-referral for affiliate vouchers
        if (voucher.affiliateUser) {
          const affiliateId =
            typeof voucher.affiliateUser === 'object'
              ? voucher.affiliateUser.id
              : voucher.affiliateUser
          if (affiliateId === user.id) {
            throw new Error('Bạn không thể sử dụng mã voucher affiliate của chính mình')
          }
        }
      } catch (e) {
        throw new ServerNotification((e as Error).message)
      }

      voucherDiscountAmount = calculateVoucherDiscount(voucher, totalPrice)
      totalPrice = totalPrice - voucherDiscountAmount
      totalDiscount = totalDiscount + voucherDiscountAmount
      voucherId = voucher.id

      // Affiliate commission calculation
      if (voucher.affiliateUser && voucher.commissionType && voucher.commissionValue) {
        affiliateUserId =
          typeof voucher.affiliateUser === 'object'
            ? voucher.affiliateUser.id
            : voucher.affiliateUser
        if (voucher.commissionType === 'percentage') {
          affiliateCommission = Math.round((quantity * pv.price * voucher.commissionValue) / 100)
        } else {
          affiliateCommission = voucher.commissionValue * quantity
        }
      }
    }

    let formSubmissionId: number | undefined
    if (formSubmissionInput) {
      try {
        const [formSubmission] = await tx
          .insert(form_submissions)
          .values({
            form: formSubmissionInput.formId,
            user: user.id,
            submissionData: formSubmissionInput.submissionData,
          })
          .returning({ id: form_submissions.id })

        if (!formSubmission) {
          throw new Error('Form submission insert returned no document')
        }
        formSubmissionId = formSubmission.id
      } catch {
        throw new ServerNotification('Vui lòng điền đầy đủ thông tin giao hàng')
      }
    }

    const [newUser] = await tx
      .update(users)
      .set({ balance: sql`COALESCE(${users.balance}, 0) - ${totalPrice}` })
      .where(
        and(
          eq(users.id, user.id),
          ...(partner ? [sql`${users.balance} IS NOT NULL`] : []),
          sql`COALESCE(${users.balance}, 0) >= ${totalPrice}`,
        ),
      )
      .returning({ balance: users.balance })
    if (!newUser) {
      const [existingUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1)
      if (!existingUser) throw new ServerNotification('Không tìm thấy người dùng')
      throw new ServerNotification('Số dư không đủ')
    }
    if (newUser.balance === null || newUser.balance === undefined || newUser.balance < 0) {
      throw new ServerNotification('Số dư không đủ')
    }
    const newUserBalance = newUser.balance

    const defaultSupplierId =
      pv.defaultSupplier && typeof pv.defaultSupplier === 'object'
        ? pv.defaultSupplier.id
        : pv.defaultSupplier

    let cost = 0
    let revenue = totalPrice
    let supplierPaid = false

    if (defaultSupplierId) {
      const [variantSupply] = await tx
        .select()
        .from(product_variant_supplies)
        .where(
          and(
            eq(product_variant_supplies.supplier, defaultSupplierId as number),
            eq(product_variant_supplies.productVariant, pv.id as number),
          ),
        )
        .limit(1)

      if (variantSupply) {
        cost = (variantSupply.cost ?? 0) * quantity
        revenue = totalPrice - cost
        supplierPaid = variantSupply.prepaid ?? false
      }
    }

    const [order] = await tx
      .insert(orders)
      .values({
        status: 'IN_QUEUE',
        ...(partner ? { partnerOrderKey: partner.key, partnerRequestHash: partner.hash } : {}),
        orderedBy: user.id,
        productVariant: pv.id,
        formSubmission: formSubmissionId,
        quantity: quantity,
        totalDiscount: totalDiscount,
        subTotal: subTotal,
        totalPrice: totalPrice,
        supplier: defaultSupplierId as number | undefined,
        cost: cost,
        revenue: revenue,
        supplierPaid: supplierPaid,
        ...(voucherId ? { voucher: voucherId, voucherDiscount: voucherDiscountAmount } : {}),
        ...(affiliateUserId
          ? {
              affiliateUser: affiliateUserId,
              affiliateCommission: affiliateCommission,
              affiliatePaid: false,
            }
          : {}),
      })
      .returning({
        id: orders.id,
        quantity: orders.quantity,
      })
    if (!order) throw new ServerNotification('Tạo đơn hàng thất bại')
    ;(order as any).productVariant = pv

    await tx.insert(transactions).values({
      amount: -totalPrice,
      user: user.id,
      description: `Thanh toán đơn hàng #${order.id}`,
      balance: newUserBalance,
    })

    if (voucherId) {
      await tx
        .update(vouchers)
        .set({ usedCount: sql`COALESCE(${vouchers.usedCount}, 0) + 1` })
        .where(eq(vouchers.id, voucherId))
    }

    return order
  })

  after(async () => {
    try {
      await Promise.all([
        // update product and product_variant sold
        db
          .update(products)
          .set({ sold: sql`${products.sold} + ${quantity}` })
          .where(eq(products.id, typeof pv.product === 'object' ? pv.product.id : pv.product)),
        db
          .update(product_variants)
          .set({ sold: sql`${product_variants.sold} + ${quantity}` })
          .where(eq(product_variants.id, pv.id)),
        discordWebhook({
          subject: `Thanh Toán Đơn Hàng`,
          message: `Người dùng: ${user.email} \nĐơn hàng: **#${order.id}** \nSản phẩm: **${pv.name}** x${quantity} \nSố tiền: **${formatPrice(totalPrice)}**${voucherDiscountAmount > 0 ? ` \nVoucher giảm: **${formatPrice(voucherDiscountAmount)}**` : ''}`,
          color: '#00FF00',
          channel: 'activities',
        }),
      ])
    } catch (e) {
      payload.logger.error({
        err: e,
        message: `Failed to execute after() callbacks for order #${order.id}`,
      })
    }
  })

  let updatedOrder = order as any
  const result = await autoProcessOrder(order.id)
  if (!result?.success) {
    await sendNewOrderStaffNotification(order)
  } else {
    try {
      const dbOrder = await payload.findByID({
        collection: 'orders',
        id: order.id,
        overrideAccess: true,
      })
      updatedOrder = { ...order, ...dbOrder }
    } catch (e) {
      console.error('[checkoutAction] Failed to fetch updated order status:', e)
    }
  }

  return { order: updatedOrder }
}
