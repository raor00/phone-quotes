import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/server-session'
import { calculateQuotationWithRules, type QuotationAnswers } from '@/lib/quotation-engine'
import type { QuotationFaults } from '@/lib/quotation-utils'
import type { QuotationRule } from '@/lib/types'

function toBoolean(value: unknown): boolean {
  return value === true
}

function sanitizeFaults(input: unknown): QuotationFaults {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  return {
    pantalla: toBoolean(raw.pantalla),
    bateria: toBoolean(raw.bateria),
    faceId: toBoolean(raw.faceId),
    camara: toBoolean(raw.camara),
    tapaTrasera: toBoolean(raw.tapaTrasera),
    botones: toBoolean(raw.botones),
    parlantesMic: toBoolean(raw.parlantesMic),
    puertoCarga: toBoolean(raw.puertoCarga),
    senal: toBoolean(raw.senal),
    danoAgua: toBoolean(raw.danoAgua),
    noEnciende: toBoolean(raw.noEnciende),
  }
}

export async function POST(request: Request) {
  const { supabase, user } = await getSessionUser()
  if (!supabase || !user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const body = await request.json().catch(() => ({}))
    const model = String(body?.model || '').trim()
    const salePrice = Number(body?.salePrice || 0)
    const batteryPercent = Number(body?.batteryPercent || 0)
    const faults = sanitizeFaults(body?.faults)
    const answers = (body?.answers || {}) as QuotationAnswers

    if (!model || !Number.isFinite(salePrice) || salePrice <= 0) {
      return NextResponse.json({ error: 'Datos invalidos para calcular cotizacion' }, { status: 400 })
    }

    let rules: QuotationRule[] = []
    const { data, error } = await supabase
      .from('quotation_rules')
      .select('*')
      .eq('active', true)
      .in('model', ['*', model])
      .order('priority', { ascending: true })

    if (!error && data) {
      rules = (data as unknown) as QuotationRule[]
    }

    const result = calculateQuotationWithRules({
      model,
      salePrice,
      batteryPercent,
      faults,
      answers,
      rules,
    })

    return NextResponse.json({ result })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error interno' },
      { status: 500 }
    )
  }
}
