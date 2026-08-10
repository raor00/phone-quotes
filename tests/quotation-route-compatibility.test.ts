import { describe, expect, it } from 'vitest'
import * as canonicalCollectionRoute from '@/app/api/quotations/route'
import * as canonicalByIdRoute from '@/app/api/quotations/[id]/route'
import * as referencePriceRoute from '@/app/api/quotations/reference-price/route'
import * as imageAssetsRoute from '@/app/api/quotations/image-assets/route'
import * as legacySaveRoute from '@/app/api/quotations/save/route'
import * as legacyLoadRoute from '@/app/api/quotations/load/[id]/route'

describe('quotation route consolidation compatibility', () => {
  it('expone handlers REST canónicos para collection, id y reference-price', () => {
    expect(typeof canonicalCollectionRoute.GET).toBe('function')
    expect(typeof canonicalCollectionRoute.POST).toBe('function')

    expect(typeof canonicalByIdRoute.GET).toBe('function')
    expect(typeof canonicalByIdRoute.PUT).toBe('function')

    expect(typeof referencePriceRoute.GET).toBe('function')
    expect(typeof imageAssetsRoute.GET).toBe('function')
  })

  it('mantiene wrappers temporales de compatibilidad para save/load', () => {
    expect(legacySaveRoute.POST).toBe(canonicalCollectionRoute.POST)
    expect(legacyLoadRoute.GET).toBe(canonicalByIdRoute.GET)
  })
})
