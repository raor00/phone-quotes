import { NextResponse } from 'next/server'
import { listQuotationImageAssetsResponseSchema } from '@/lib/api/contracts'
import { getSessionUser } from '@/lib/server-session'

function unauthorized() {
  return NextResponse.json(
    { error: { code: 'UNAUTHORIZED', message: 'No autorizado' } },
    { status: 401 }
  )
}

export async function GET() {
  const { supabase, user } = await getSessionUser()
  if (!supabase || !user) {
    return unauthorized()
  }

  const { data, error } = await supabase
    .from('quotation_image_assets')
    .select('model, question_key, asset_path')
    .eq('active', true)

  if (error) {
    return NextResponse.json(
      {
        error: {
          code: 'DB_ERROR',
          message: error.message,
        },
      },
      { status: 500 }
    )
  }

  const response = listQuotationImageAssetsResponseSchema.parse({
    assets: data ?? [],
  })

  return NextResponse.json(response)
}
