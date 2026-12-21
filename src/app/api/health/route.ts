import { NextResponse } from 'next/server'
import { Pool } from 'pg'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const globalForHealth = globalThis as typeof globalThis & {
  __sgzHealthPool?: Pool
}

function getHealthPool(): Pool | null {
  const connectionString = process.env.DATABASE_URI
  if (!connectionString) return null

  if (!globalForHealth.__sgzHealthPool) {
    const pool = new Pool({
      connectionString,
      max: 1,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 2_000,
      query_timeout: 2_000,
    })
    pool.on('error', (error) => {
      console.error('[api/health] Idle database pool error:', error)
    })
    globalForHealth.__sgzHealthPool = pool
  }

  return globalForHealth.__sgzHealthPool
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const isLivenessOnly = searchParams.get('live') === '1'
  const timestamp = new Date().toISOString()
  const uptime = Math.floor(process.uptime())
  const headers = { 'Cache-Control': 'no-store' }

  if (isLivenessOnly) {
    return NextResponse.json(
      {
        status: 'ok',
        checks: { app: 'ok', database: 'skipped' },
        uptime,
        timestamp,
      },
      { status: 200, headers },
    )
  }

  const pool = getHealthPool()
  if (!pool) {
    return NextResponse.json(
      {
        status: 'error',
        checks: { app: 'ok', database: 'unconfigured' },
        uptime,
        timestamp,
      },
      { status: 503, headers },
    )
  }

  try {
    await pool.query('SELECT 1')
    return NextResponse.json(
      {
        status: 'ok',
        checks: { app: 'ok', database: 'ok' },
        uptime,
        timestamp,
      },
      { status: 200, headers },
    )
  } catch (error) {
    console.error('[api/health] Database check failed:', error)
    return NextResponse.json(
      {
        status: 'error',
        checks: { app: 'ok', database: 'unreachable' },
        uptime,
        timestamp,
      },
      { status: 503, headers },
    )
  }
}
