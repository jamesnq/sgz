import { config } from '@/config'
import { authenticatePartner, partnerTotal, PartnerError } from '@/services/partner'
import { checkRateLimit } from '@/utilities/rateLimit'
import payloadConfig from '@payload-config'
import { getPayload } from 'payload'

export async function GET(request: Request) {
  const respond = (body: unknown, status = 200) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
  const partner = authenticatePartner(
    config.PARTNER_API_CONFIG,
    request.headers.get('authorization'),
  )
  if (!partner) return respond({ error: 'UNAUTHORIZED' }, 401)
  if (
    !checkRateLimit(partner.userId, { action: 'partnerQuote', limit: 60, windowMs: 60000 }).allowed
  )
    return respond({ error: 'RATE_LIMITED' }, 429)

  const params = new URL(request.url).searchParams
  const variant = partner.variants.find((v) => String(v.id) === params.get('productVariantId'))
  if (!variant) return respond({ error: 'VARIANT_NOT_ALLOWED' }, 403)
  const quantity = Number(params.get('quantity'))
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100)
    return respond({ error: 'INVALID_REQUEST' }, 400)

  try {
    const payload = await getPayload({ config: payloadConfig })
    const pv = await payload.findByID({
      collection: 'product-variants',
      id: variant.id,
      depth: 1,
      disableErrors: true,
      select: {
        name: true,
        status: true,
        product: true,
        price: true,
        min: true,
        max: true,
        form: true,
      },
    })
    if (
      !pv ||
      !['AVAILABLE', 'ORDER'].includes(pv.status) ||
      typeof pv.product !== 'object' ||
      pv.product?.status !== 'PUBLIC' ||
      (pv.min && quantity < pv.min) ||
      (pv.max && quantity > pv.max) ||
      (pv.form && (typeof pv.form !== 'object' || !pv.form.fields?.length))
    ) {
      return respond({ error: 'CHECKOUT_REJECTED' }, 422)
    }
    const fields = typeof pv.form === 'object' ? pv.form?.fields : []
    return respond({
      productVariantId: variant.id,
      product: pv.product.name,
      variant: pv.name,
      quantity,
      expectedTotal: partnerTotal(pv.price, quantity, variant.discountPercent),
      fields:
        fields?.map((f) => ({
          name: f.name,
          label: f.label,
          type: f.blockType,
          required: !!f.required,
          ...(f.blockType === 'number' ? { min: f.min, max: f.max } : {}),
          ...(f.blockType === 'select'
            ? { options: f.options?.map(({ label, value }) => ({ label, value })) }
            : {}),
        })) ?? [],
    })
  } catch (error) {
    if (error instanceof PartnerError) return respond({ error: error.message }, error.status)
    return respond({ error: 'UNAVAILABLE' }, 503)
  }
}
