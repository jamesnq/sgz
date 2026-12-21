'use server'
import { getServerSession } from '@/hooks/getServerSession'
import { checkRateLimit, RATE_LIMITS } from '@/utilities/rateLimit'
import { actionClient, ServerNotification } from '@/utilities/safe-action'
import {
  calculateVoucherDiscount,
  validateVoucher,
  validateVoucherScope,
} from '@/utilities/voucher'
import payloadConfig from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import { z } from 'zod'

const ValidateVoucherSchema = z.object({
  voucherCode: z.string().min(1).max(50),
  totalPrice: z.coerce.number().min(0),
  productVariantId: z.coerce.number().int().positive(),
})

async function getRateLimitKey(userId?: number): Promise<string | number> {
  if (userId) return userId
  const hdrs = await headers()
  const forwarded = hdrs.get('x-forwarded-for')
  const ip = forwarded?.split(',')[0]?.trim() || hdrs.get('x-real-ip')?.trim() || 'guest'
  return `guest:${ip}`
}

export const validateVoucherAction = actionClient
  .schema(ValidateVoucherSchema)
  .action(async ({ parsedInput: { voucherCode, totalPrice, productVariantId } }) => {
    const session = await getServerSession().catch(() => ({ user: null }))
    const user = session?.user ?? null

    const rlKey = await getRateLimitKey(user?.id)
    const rl = checkRateLimit(rlKey, RATE_LIMITS.validateVoucher)
    if (!rl.allowed) {
      throw new ServerNotification(
        `Bạn thao tác quá nhanh, vui lòng thử lại sau ${Math.ceil(rl.retryAfterMs / 1000)}s`,
      )
    }

    const payload = await getPayload({ config: payloadConfig })

    const { docs: vouchers } = await payload.find({
      collection: 'vouchers',
      where: { code: { equals: voucherCode.toUpperCase().trim() } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const voucher = vouchers[0]
    if (!voucher) {
      throw new ServerNotification('Mã voucher không hợp lệ')
    }

    try {
      validateVoucher(voucher, totalPrice)

      // Prevent self-referral for affiliate vouchers when user is signed in
      if (user && voucher.affiliateUser) {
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

    // Fetch product variant to get parent product ID for scope check
    const pv = await payload.findByID({
      collection: 'product-variants',
      id: productVariantId,
      depth: 1,
      select: { product: true },
    })
    if (!pv) {
      throw new ServerNotification('Không tìm thấy sản phẩm')
    }

    try {
      validateVoucherScope(
        voucher,
        typeof pv.product === 'object' ? pv.product.id : pv.product,
        productVariantId,
      )
    } catch (e) {
      throw new ServerNotification((e as Error).message)
    }

    const discountAmount = calculateVoucherDiscount(voucher, totalPrice)

    return {
      discountAmount,
      discountType: voucher.discountType,
      discountValue: voucher.discountValue,
      code: voucher.code,
    }
  })
