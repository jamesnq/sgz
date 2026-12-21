import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET, POST } from '@/app/api/partner/v1/orders/route'
import { GET as quote } from '@/app/api/partner/v1/quote/route'
import { partnerInput, requestHash, validatePartnerFields } from '../partner'
import type { Form } from '@/payload-types'

const mocks = vi.hoisted(() => ({
  config: { PARTNER_API_CONFIG: '', PAYLOAD_SECRET: 'test' },
  find: vi.fn(),
  lookup: vi.fn(),
  checkout: vi.fn(),
}))
vi.mock('@/config', () => ({ config: mocks.config }))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@/services/checkout.service', () => ({ checkoutWithUser: mocks.checkout }))
vi.mock('@/utilities/safe-action', () => ({ ServerNotification: class extends Error {} }))
vi.mock('@/utilities/rateLimit', () => ({
  checkRateLimit: () => ({ allowed: true }),
  RATE_LIMITS: {},
}))
vi.mock('payload', () => ({
  getPayload: () => ({
    findByID: mocks.find,
    db: {
      drizzle: { select: () => ({ from: () => ({ where: () => ({ limit: mocks.lookup }) }) }) },
    },
  }),
}))

const token = 'a'.repeat(64)
const headers = { authorization: 'Bearer ' + token, 'content-type': 'application/json' }
const input = { externalOrderId: 'A-1', productVariantId: 7, quantity: 1, expectedTotal: 899 }
const post = (body: unknown) =>
  POST(
    new Request('https://test/orders', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }),
  )
const get = () => GET(new Request('https://test/orders?externalOrderId=A-1', { headers }))
const row = {
  orderId: 44,
  status: 'COMPLETED',
  hash: requestHash(partnerInput.parse(input), 'test'),
  deliveryContent: { key: 'sample' },
  message: null,
  note: 'internal',
}
beforeEach(() => {
  vi.resetAllMocks()
  mocks.config.PARTNER_API_CONFIG = JSON.stringify({
    userId: 12,
    keyHash: createHash('sha256').update(token).digest('hex'),
    variants: [{ id: 7, discountPercent: 10 }],
  })
  mocks.lookup.mockResolvedValue([])
  mocks.find.mockResolvedValue({ id: 12, roles: ['user'] })
})

describe('partner orders', () => {
  it('fails closed and rejects overrides or unlisted variants', async () => {
    expect((await GET(new Request('https://test'))).status).toBe(401)
    expect((await post({ ...input, userId: 99 })).status).toBe(400)
    expect((await post({ ...input, voucherCode: 'PROMO' })).status).toBe(400)
    expect((await post({ ...input, productVariantId: 8 })).status).toBe(403)
    mocks.config.PARTNER_API_CONFIG = ''
    expect((await post(input)).status).toBe(401)
    expect(mocks.checkout).not.toHaveBeenCalled()
  })
  it('quotes the rounded discount and only exposes public form metadata', async () => {
    mocks.find.mockResolvedValue({
      price: 999,
      status: 'ORDER',
      product: { status: 'PUBLIC' },
      fixedStock: 'secret',
      form: { fields: [{ name: 'account', blockType: 'text', required: true }] },
    })
    const result = await quote(
      new Request('https://test/quote?productVariantId=7&quantity=1', { headers }),
    )
    expect(await result.json()).toEqual({
      productVariantId: 7,
      quantity: 1,
      expectedTotal: 899,
      fields: [{ name: 'account', type: 'text', required: true }],
    })
  })
  it('rejects missing and unrecognized fields', () => {
    const form = { fields: [{ name: 'account', blockType: 'text', required: true }] } as Form
    expect(() => validatePartnerFields(form, {})).toThrow('INVALID_FIELDS')
    expect(() => validatePartnerFields(form, { account: 'ok', extra: 1 })).toThrow('INVALID_FIELDS')
  })
  it.each(['IN_QUEUE', 'IN_PROCESS', 'USER_UPDATE', 'REFUND'])(
    'hides delivery in %s',
    async (status) => {
      mocks.lookup.mockResolvedValue([{ ...row, status }])
      expect(await (await get()).json()).toEqual({ orderId: 44, status })
    },
  )
  it('replays a completed order without charging again and rejects a changed payload', async () => {
    mocks.lookup.mockResolvedValue([row])
    expect(await (await post(input)).json()).toEqual({
      orderId: 44,
      status: 'COMPLETED',
      deliveryContent: row.deliveryContent,
      message: null,
    })
    expect((await post({ ...input, quantity: 2 })).status).toBe(409)
    expect(mocks.checkout).not.toHaveBeenCalled()
  })
  it('recovers a committed order when checkout throws after commit', async () => {
    mocks.lookup.mockResolvedValueOnce([]).mockResolvedValueOnce([row])
    mocks.checkout.mockRejectedValue(new Error('after commit'))
    expect((await post(input)).status).toBe(200)
    expect(mocks.checkout).toHaveBeenCalledWith(
      expect.objectContaining({ user: { id: 12, roles: ['user'] } }),
      expect.objectContaining({
        partner: expect.objectContaining({ key: '12:A-1', discountPercent: 10 }),
      }),
    )
  })
})
