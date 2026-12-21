import { userHasRole } from '@/access/hasRoles'
import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { NextRequest } from 'next/server'
import { CollectionSlug, getPayload, type PayloadRequest } from 'payload'

const ALLOWED_PREVIEW_COLLECTIONS: ReadonlySet<string> = new Set(['products', 'posts'])

export async function GET(req: NextRequest): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const { searchParams } = new URL(req.url)
  const path = searchParams.get('path')
  const collection = searchParams.get('collection') as CollectionSlug | null
  const slug = searchParams.get('slug')

  const previewSecret = searchParams.get('previewSecret')

  if (previewSecret) {
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  if (!path || !collection || !slug) {
    return new Response('Missing required preview parameters', { status: 400 })
  }

  // Strictly block protocol-relative URLs (//evil.com), backslashes, or external redirects
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    return new Response('This endpoint can only be used for internal previews', { status: 400 })
  }

  if (!ALLOWED_PREVIEW_COLLECTIONS.has(collection)) {
    return new Response('Collection not allowed for preview', { status: 400 })
  }

  let authResult: Awaited<ReturnType<typeof payload.auth>>
  try {
    authResult = await payload.auth({
      req: req as unknown as PayloadRequest,
      headers: req.headers,
    })
  } catch (error) {
    payload.logger.error({ err: error }, 'Error verifying token for live preview')
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  const draft = await draftMode()

  if (!authResult.user || !userHasRole(authResult.user, ['admin', 'staff'])) {
    draft.disable()
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  // Verify the given slug exists
  try {
    const docs = await payload.find({
      collection,
      draft: true,
      limit: 1,
      pagination: false,
      depth: 0,
      select: {},
      where: {
        slug: {
          equals: slug,
        },
      },
    })

    if (!docs.docs.length) {
      return new Response('Document not found', { status: 404 })
    }
  } catch (error) {
    payload.logger.error({ err: error }, 'Error verifying document for live preview')
    return new Response('Error verifying preview document', { status: 500 })
  }

  draft.enable()
  redirect(path)
}
