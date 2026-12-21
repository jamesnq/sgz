import { buildLlmsSummaryMarkdown, getLlmsCatalogData } from '@/utilities/llmsCatalog'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  const data = await getLlmsCatalogData()
  const markdown = buildLlmsSummaryMarkdown(data)

  return new Response(markdown, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  })
}
