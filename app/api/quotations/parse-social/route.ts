import { NextResponse } from 'next/server'
import { requireServerSession } from '@/lib/server-session'
import { analyzeSocialQuotation } from '@/lib/social-quotation'
import { ZodError } from 'zod'
import { parseSocialRequestSchema, parseSocialResponseSchema } from '@/lib/api/contracts'

export async function POST(request: Request) {
  const session = await requireServerSession()
  if (!session.ok) {
    return NextResponse.json(
      { error: { code: 'UNAUTHORIZED', message: 'No autorizado' } },
      { status: 401 }
    )
  }

  try {
    const rawBody = await request.json().catch(() => ({}))
    const body = parseSocialRequestSchema.parse(rawBody)
    const parsed = analyzeSocialQuotation(body.text.trim())

    const response = parseSocialResponseSchema.parse({ parsed })

    return NextResponse.json(response)
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'El texto del formulario no es válido',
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
