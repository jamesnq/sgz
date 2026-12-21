import { config } from '@/config'
import { orders } from '@/payload-generated-schema'
import { checkoutWithUser } from '@/services/checkout.service'
import {
  authenticatePartner,
  externalId,
  partnerInput,
  PartnerError,
  requestHash,
} from '@/services/partner'
import { checkRateLimit, RATE_LIMITS } from '@/utilities/rateLimit'
import { ServerNotification } from '@/utilities/safe-action'
import payloadConfig from '@payload-config'
import { and, eq } from '@payloadcms/db-postgres/drizzle'
import { getPayload } from 'payload'

const respond = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })

async function readInput(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') {
    throw new PartnerError(415, 'JSON_REQUIRED')
  }
  const reader = request.body?.getReader()
  if (!reader) throw new PartnerError(400, 'INVALID_REQUEST')
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 32768) {
      await reader.cancel()
      throw new PartnerError(413, 'BODY_TOO_LARGE')
    }
    chunks.push(value)
  }
  try {
    return partnerInput.parse(JSON.parse(Buffer.concat(chunks).toString()))
  } catch {
    throw new PartnerError(400, 'INVALID_REQUEST')
  }
}

async function handle(request: Request) {
  try {
    const partner = authenticatePartner(
      config.PARTNER_API_CONFIG,
      request.headers.get('authorization'),
    )
    if (!partner) return respond({ error: 'UNAUTHORIZED' }, 401)
    const { userId } = partner
    const limit =
      request.method === 'POST'
        ? RATE_LIMITS.checkout
        : { action: 'partnerStatus', limit: 60, windowMs: 60000 }
    if (!checkRateLimit(userId, limit).allowed) return respond({ error: 'RATE_LIMITED' }, 429)

    const input = request.method === 'POST' ? await readInput(request) : null
    const id = externalId.safeParse(
      input?.externalOrderId ?? new URL(request.url).searchParams.get('externalOrderId'),
    )
    if (!id.success) return respond({ error: 'INVALID_REQUEST' }, 400)
    const key = `${userId}:${id.data}`
    const hash = input && requestHash(input, config.PAYLOAD_SECRET)
    const payload = await getPayload({ config: payloadConfig })
    const lookup = async () => {
      const [row] = await payload.db.drizzle
        .select({
          orderId: orders.id,
          status: orders.status,
          hash: orders.partnerRequestHash,
          deliveryContent: orders.deliveryContent,
          message: orders.message,
        })
        .from(orders)
        .where(and(eq(orders.partnerOrderKey, key), eq(orders.orderedBy, userId)))
        .limit(1)
      if (!row) return null
      if (hash && row.hash !== hash) throw new PartnerError(409, 'ORDER_CONFLICT')
      return respond({
        orderId: row.orderId,
        status: row.status,
        ...(row.status === 'COMPLETED'
          ? { deliveryContent: row.deliveryContent, message: row.message }
          : {}),
      })
    }
    const previous = await lookup()
    if (previous) return previous
    if (!input || !hash) return respond({ error: 'NOT_FOUND' }, 404)
    const variant = partner.variants.find((v) => v.id === input.productVariantId)
    if (!variant) return respond({ error: 'VARIANT_NOT_ALLOWED' }, 403)
    const user = await payload.findByID({
      collection: 'users',
      id: userId,
      depth: 0,
      disableErrors: true,
      select: { roles: true, email: true },
    })
    if (!user || user.roles?.length !== 1 || user.roles[0] !== 'user') {
      return respond({ error: 'PARTNER_DISABLED' }, 403)
    }
    try {
      await checkoutWithUser(
        { parsedInput: input, user },
        {
          skipRateLimit: true,
          partner: {
            key,
            hash,
            discountPercent: variant.discountPercent,
            expectedTotal: input.expectedTotal,
          },
        },
      )
    } catch (error) {
      // A concurrent request may have won the unique index, or post-commit processing failed.
      const committed = await lookup()
      if (committed) return committed
      throw error
    }
    return (await lookup()) ?? respond({ error: 'RETRY_SAME_ID' }, 503)
  } catch (error) {
    if (error instanceof PartnerError) return respond({ error: error.message }, error.status)
    if (error instanceof ServerNotification) {
      return respond(
        {
          error: error.message === 'Số dư không đủ' ? 'INSUFFICIENT_BALANCE' : 'CHECKOUT_REJECTED',
        },
        422,
      )
    }
    return respond({ error: 'RETRY_SAME_ID' }, 503)
  }
}

export { handle as POST, handle as GET }
