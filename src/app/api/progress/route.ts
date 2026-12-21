import { userHasRole } from '@/access/hasRoles'
import { getTaskProgress } from '@/utilities/progress-store'
import payloadConfig from '@payload-config'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

export async function GET(request: Request) {
  const payload = await getPayload({ config: payloadConfig })
  const { user } = await payload.auth({ headers: request.headers })
  if (!user || !userHasRole(user, ['admin', 'staff'])) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const taskId = searchParams.get('taskId')

  if (!taskId) {
    return NextResponse.json({ message: 'taskId is required' }, { status: 400 })
  }

  const progress = getTaskProgress(taskId)

  if (!progress) {
    return NextResponse.json({ message: 'Task not found' }, { status: 404 })
  }

  // Calculate ETA
  const elapsed = Date.now() - progress.startedAt
  const rate = elapsed > 0 ? progress.processed / (elapsed / 1000) : 0 // items per second
  const remaining = progress.total - progress.processed
  let eta = 0
  if (rate > 0) {
    eta = remaining / rate
  }

  return NextResponse.json({ ...progress, eta, rate })
}
