import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

describe('quotes page API-only migration', () => {
  const filePath = path.join(process.cwd(), 'app/quotes/page.tsx')

  it('evita acceso directo a Supabase desde app/quotes/page.tsx', () => {
    const source = readFileSync(filePath, 'utf8')

    expect(source).not.toContain("@/lib/supabase/client")
    expect(source).not.toContain('createClient(')
    expect(source).not.toContain(".from('quotations')")
    expect(source).not.toContain(".from('products')")
    expect(source).not.toContain(".from('quotation_image_assets')")
  })

  it('consume la superficie REST canónica desde quotationApi', () => {
    const source = readFileSync(filePath, 'utf8')

    expect(source).toContain('quotationApi.listRecent(20)')
    expect(source).toContain('quotationApi.listImageAssets()')
    expect(source).toContain('quotationApi.getReferencePrice(')
    expect(source).toContain('quotationApi.create(')
    expect(source).not.toContain('quotationApi.save(')
  })
})
