import { quotationDefaultSalePrice } from '@/lib/quotation-utils'

type Row = Record<string, unknown>

const mockDb: Record<string, Row[]> = {
  quotations: [],
  quotation_rules: [],
  quotation_image_assets: [],
  products: Object.entries(quotationDefaultSalePrice).map(([modelo, precio_venta]) => ({
    id: modelo,
    modelo,
    precio_venta,
    tienda: 'Manzana Usada',
  })),
}

class QueryBuilder {
  private filters: Array<(row: Row) => boolean> = []
  private sorter: ((a: Row, b: Row) => number) | null = null
  private take: number | null = null

  constructor(private table: string) {}

  select(...args: unknown[]) {
    void args
    return this
  }

  eq(key: string, value: unknown) {
    this.filters.push((row) => row[key] === value)
    return this
  }

  in(key: string, values: unknown[]) {
    this.filters.push((row) => values.includes(row[key]))
    return this
  }

  order(key: string, options?: { ascending?: boolean }) {
    const ascending = options?.ascending !== false
    this.sorter = (a, b) => {
      const left = a[key]
      const right = b[key]
      if (left === right) return 0
      if (left == null) return 1
      if (right == null) return -1
      return ascending ? String(left).localeCompare(String(right)) : String(right).localeCompare(String(left))
    }
    return this
  }

  limit(value: number) {
    this.take = value
    return this
  }

  insert(payload: Row) {
    const row = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      ...payload,
    }
    mockDb[this.table] = [row, ...(mockDb[this.table] || [])]
    return Promise.resolve({ data: row, error: null })
  }

  private execute() {
    let data = [...(mockDb[this.table] || [])]
    for (const filter of this.filters) data = data.filter(filter)
    if (this.sorter) data.sort(this.sorter)
    if (typeof this.take === 'number') data = data.slice(0, this.take)
    return { data, error: null }
  }

  then<TResult1 = { data: Row[]; error: null }, TResult2 = never>(
    onfulfilled?: ((value: { data: Row[]; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ) {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected)
  }
}

export function createMockSupabaseClient() {
  return {
    from(table: string) {
      return new QueryBuilder(table)
    },
  }
}
