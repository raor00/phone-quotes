import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/server-session'
import { analyzeSocialQuotation } from '@/lib/social-quotation'

export async function POST(request: Request) {
  const { supabase, user } = await getSessionUser()
  if (!supabase || !user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const body = await request.json().catch(() => ({}))
    const text = String(body?.text || '').trim()

    if (!text) {
      return NextResponse.json({ error: 'El texto del formulario no puede estar vacio' }, { status: 400 })
    }

    const parsed = analyzeSocialQuotation(text)

    return NextResponse.json({ parsed })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error interno' },
      { status: 500 }
    )
  }
}
