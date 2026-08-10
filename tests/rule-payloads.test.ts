import { describe, expect, it } from 'vitest'
import { buildRuleInsertPayload, buildRuleUpdatePayload } from '@/lib/store/rule-payloads'

describe('buildRuleInsertPayload', () => {
  it('habilita active=true cuando no viene en input', () => {
    const payload = buildRuleInsertPayload({
      model: 'iPhone 15',
      question_key: 'face_id',
      operator: 'eq',
      deduction_type: 'fixed',
      deduction_value: 50,
    })

    expect(payload.active).toBe(true)
    expect(payload.model).toBe('iPhone 15')
  })

  it('respeta active=false explícito', () => {
    const payload = buildRuleInsertPayload({
      model: 'iPhone 15',
      question_key: 'caja_original',
      operator: 'eq',
      deduction_type: 'percent',
      deduction_value: 3,
      active: false,
    })

    expect(payload.active).toBe(false)
  })
})

describe('buildRuleUpdatePayload', () => {
  it('agrega updated_at al payload de update', () => {
    const payload = buildRuleUpdatePayload({ active: false })

    expect(payload.active).toBe(false)
    expect(payload.updated_at).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('preserva valores existentes y solo añade timestamp', () => {
    const payload = buildRuleUpdatePayload({ priority: 10, notes: 'ajuste manual' })

    expect(payload.priority).toBe(10)
    expect(payload.notes).toBe('ajuste manual')
    expect(typeof payload.updated_at).toBe('string')
  })
})
