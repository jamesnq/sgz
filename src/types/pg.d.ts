declare module 'pg' {
  export interface PoolConfig {
    connectionString?: string
    max?: number
    idleTimeoutMillis?: number
    connectionTimeoutMillis?: number
    query_timeout?: number
  }

  export interface QueryResult {
    rows: Record<string, unknown>[]
    rowCount: number | null
  }

  export class Pool {
    constructor(config?: PoolConfig)
    query(text: string): Promise<QueryResult>
    on(event: 'error', listener: (error: Error) => void): this
    end(): Promise<void>
  }
}
