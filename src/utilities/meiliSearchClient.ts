import { config } from '@/config'
import { instantMeiliSearch } from '@meilisearch/instant-meilisearch'
export const instantSearchClient = instantMeiliSearch(
  config.NEXT_PUBLIC_MEILI_HOST || 'http://127.0.0.1:7700',
  config.NEXT_PUBLIC_MEILI_SEARCH_KEY || '',
)
