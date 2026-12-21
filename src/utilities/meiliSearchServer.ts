import { config } from '@/config'
import { Meilisearch } from 'meilisearch'

export const meiliSearchServer = new Meilisearch({
  host: config.NEXT_PUBLIC_MEILI_HOST || 'http://127.0.0.1:7700',
  apiKey: config.MEILI_MASTER_KEY || '',
})
