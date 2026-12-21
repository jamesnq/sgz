import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import type { Form } from '@/payload-types'

const id = z.number().int().positive().max(2147483647)
const partnerSchema = z.strictObject({
  userId: id,
  keyHash: z.string().regex(/^[a-f0-9]{64}$/),
  variants: z
    .array(
      z.strictObject({
        id,
        discountPercent: z.number().min(0).lt(100),
      }),
    )
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length),
})

export function authenticatePartner(raw: string | undefined, header: string | null) {
  if (!raw || !header?.match(/^Bearer [a-f0-9]{64}$/)) return null
  try {
    const partner = partnerSchema.parse(JSON.parse(raw))
    const digest = createHash('sha256').update(header.slice(7)).digest()
    return timingSafeEqual(digest, Buffer.from(partner.keyHash, 'hex')) ? partner : null
  } catch {
    return null
  }
}

export const externalId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/)
export const partnerInput = z.strictObject({
  externalOrderId: externalId,
  productVariantId: id,
  quantity: z.number().int().min(1).max(100),
  expectedTotal: z.number().int().positive(),
  shippingFields: z
    .record(z.string().max(100), z.union([z.string().max(2048), z.number(), z.boolean()]))
    .default({}),
})

export function requestHash(input: z.infer<typeof partnerInput>, secret: string) {
  const fields = Object.entries(input.shippingFields).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  )
  return createHmac('sha256', secret)
    .update(JSON.stringify({ ...input, shippingFields: fields }))
    .digest('hex')
}

export class PartnerError extends Error {
  constructor(
    public status: number,
    code: string,
  ) {
    super(code)
  }
}

export function partnerTotal(price: number, quantity: number, discountPercent: number) {
  const base = price * quantity
  const total = base - Math.round((base * discountPercent) / 100)
  if (!Number.isSafeInteger(base) || !Number.isSafeInteger(total) || total <= 0) {
    throw new PartnerError(422, 'INVALID_PRICE')
  }
  return total
}

export function validatePartnerFields(
  form: Form | null | undefined,
  data: Record<string, unknown>,
) {
  const fields = form?.fields ?? []
  if (Object.keys(data).some((key) => !fields.some((field) => field.name === key))) {
    throw new PartnerError(422, 'INVALID_FIELDS')
  }
  for (const field of fields) {
    const value = Object.hasOwn(data, field.name) ? data[field.name] : undefined
    if (value === undefined && !field.required) continue
    let valid = false
    switch (field.blockType) {
      case 'checkbox':
        valid = typeof value === 'boolean' && (!field.required || value)
        break
      case 'number':
        valid =
          typeof value === 'number' &&
          Number.isFinite(value) &&
          value >= (field.min ?? -Infinity) &&
          value <= (field.max ?? Infinity)
        break
      case 'select':
        valid = !!field.options?.some((option) => option.value === value)
        break
      case 'email':
        valid = z.email().safeParse(value).success
        break
      case 'text':
      case 'textarea':
        valid = typeof value === 'string' && !!value.trim()
    }
    if (!valid) throw new PartnerError(422, 'INVALID_FIELDS')
  }
}
