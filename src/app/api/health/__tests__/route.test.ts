import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const queryMock = vi.fn()
const onMock = vi.fn()

vi.mock('pg', () => ({
  Pool: vi.fn().mockImplementation(function () {
    return {
      query: queryMock,
      on: onMock,
    }
  }),
}))

import { GET } from '../route'

describe('GET /api/health', () => {
  const originalDbUri = process.env.DATABASE_URI
  const globalForHealth = globalThis as typeof globalThis & { __sgzHealthPool?: unknown }

  beforeEach(() => {
    vi.clearAllMocks()
    delete globalForHealth.__sgzHealthPool
    process.env.DATABASE_URI = 'postgresql://test:test@127.0.0.1:5432/test'
  })

  afterEach(() => {
    delete globalForHealth.__sgzHealthPool
    if (originalDbUri === undefined) {
      Reflect.deleteProperty(process.env, 'DATABASE_URI')
    } else {
      process.env.DATABASE_URI = originalDbUri
    }
  })

  it('returns 200 without querying DB when live=1', async () => {
    const res = await GET(new Request('http://localhost:3000/api/health?live=1'))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(body).toMatchObject({ status: 'ok', checks: { app: 'ok', database: 'skipped' } })
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('returns 503 when DATABASE_URI is missing', async () => {
    Reflect.deleteProperty(process.env, 'DATABASE_URI')
    const res = await GET(new Request('http://localhost:3000/api/health'))
    const body = await res.json()

    expect(res.status).toBe(503)
    expect(body).toMatchObject({ status: 'error', checks: { app: 'ok', database: 'unconfigured' } })
  })

  it('returns 200 when database query succeeds', async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ '?column?': 1 }], rowCount: 1 })
    const res = await GET(new Request('http://localhost:3000/api/health'))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(queryMock).toHaveBeenCalledWith('SELECT 1')
    expect(body).toMatchObject({ status: 'ok', checks: { app: 'ok', database: 'ok' } })
  })

  it('returns 503 without leaking error details when database query fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    queryMock.mockRejectedValueOnce(new Error('secret-host-172.17.0.1 password denied'))
    const res = await GET(new Request('http://localhost:3000/api/health'))
    const body = await res.json()

    expect(res.status).toBe(503)
    expect(body).toMatchObject({ status: 'error', checks: { app: 'ok', database: 'unreachable' } })
    expect(JSON.stringify(body)).not.toContain('secret-host')
    errorSpy.mockRestore()
  })
})
