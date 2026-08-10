import { describe, expect, it } from 'vitest'
import { buildCleanupFilters } from '@/tests/e2e/fixtures/cleanup'

describe('e2e cleanup filters', () => {
  it('construye filtros namespaced por observaciones y cliente', () => {
    const filters = buildCleanupFilters('[E2E:run-xyz]')

    expect(filters.observacionesLike).toBe('[E2E:run-xyz]%')
    expect(filters.clienteNombreLike).toBe('E2E % run-xyz%')
  })

  it('rechaza quoteTag sin prefijo e2e', () => {
    expect(() => buildCleanupFilters('manual-run')).toThrow(/quoteTag/)
  })
})
