import { NextResponse } from 'next/server'
import { requireServerSession } from '@/lib/server-session'
import { calculateQuotationWithRules } from '@/lib/quotation-engine'
import type { QuotationAnswers } from '@/lib/quotation-engine'
import type { QuotationRule } from '@/lib/types'
import { ZodError } from 'zod'
import { calculateQuotationRequestSchema, calculateQuotationResponseSchema } from '@/lib/api/contracts'

function sanitizeAnswers(input: {
  faceIdFunciona?: boolean | undefined
  historialPiezaCambiada?: boolean | undefined
  pantallaCambiada?: boolean | undefined
  cajaOriginal?: boolean | null | undefined
  detallesFisicos?: string | undefined
} | undefined): QuotationAnswers {
  const answers: QuotationAnswers = {}
  if (!input) return answers

  if (input.faceIdFunciona !== undefined) answers.faceIdFunciona = input.faceIdFunciona
  if (input.historialPiezaCambiada !== undefined) answers.historialPiezaCambiada = input.historialPiezaCambiada
  if (input.pantallaCambiada !== undefined) answers.pantallaCambiada = input.pantallaCambiada
  if (input.cajaOriginal !== undefined) answers.cajaOriginal = input.cajaOriginal
  if (input.detallesFisicos !== undefined) answers.detallesFisicos = input.detallesFisicos

  return answers
}

export async function POST(request: Request) {
  const session = await requireServerSession()
  if (!session.ok) {
    return NextResponse.json(
      { error: { code: 'UNAUTHORIZED', message: 'No autorizado' } },
      { status: 401 }
    )
  }

  const { supabase } = session

  try {
    const rawBody = await request.json().catch(() => ({}))
    const body = calculateQuotationRequestSchema.parse(rawBody)

    let rules: QuotationRule[] = []
    const { data, error } = await supabase
      .from('quotation_rules')
      .select('*')
      .eq('active', true)
      .in('model', ['*', body.model])
      .order('priority', { ascending: true })

    if (!error && data) {
      rules = (data as unknown) as QuotationRule[]
    }

    const result = calculateQuotationWithRules({
      model: body.model,
      salePrice: body.salePrice,
      batteryPercent: body.batteryPercent,
      faults: body.faults as Parameters<typeof calculateQuotationWithRules>[0]['faults'],
      answers: sanitizeAnswers(body.answers),
      rules,
    })

    const response = calculateQuotationResponseSchema.parse({ result })
    return NextResponse.json(response)
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Datos inválidos para calcular cotización',
            fieldErrors: err.flatten().fieldErrors,
          },
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: err instanceof Error ? err.message : 'Error interno',
        },
      },
      { status: 500 }
    )
  }
}
