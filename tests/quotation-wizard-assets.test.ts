import { describe, expect, it } from 'vitest'
import { createWizardAssetLookupKey, resolveWizardAsset } from '@/lib/quotation-wizard/assets'

describe('quotation wizard asset resolver', () => {
  it('cae a asset genérico por paso cuando no existe override de modelo', () => {
    const source = resolveWizardAsset({
      model: 'iPhone 15 Pro',
      step: 'pantalla',
      imageAssets: {},
      failedPaths: {},
    })

    expect(source.resolvedPath).toBe('/quotation-wizard/iphone-15-pro/pantalla.svg')
    expect(source.imageSrc).toBe('/quotation-wizard/iphone-15-pro/pantalla.svg')

    const fallback = resolveWizardAsset({
      model: 'iPhone 15 Pro',
      step: 'pantalla',
      imageAssets: {},
      failedPaths: { [source.resolvedPath]: true },
    })

    expect(fallback.imageSrc).toBe('/quotation-wizard/_generic/pantalla.svg')
  })

  it('usa asset mapeado generic:{step} cuando está disponible', () => {
    const source = resolveWizardAsset({
      model: 'modelo-no-catalogado',
      step: 'face_id',
      imageAssets: {
        'generic:face_id': '/quotation-wizard/_generic/face_id.svg',
      },
      failedPaths: {},
    })

    expect(source.resolvedPath).toBe('/quotation-wizard/_generic/face_id.svg')
    expect(source.imageSrc).toBe('/quotation-wizard/_generic/face_id.svg')
  })

  it('acepta assets genéricos provenientes de semilla con clave *:{step}', () => {
    const source = resolveWizardAsset({
      model: 'iPhone 14 Pro',
      step: 'pantalla',
      imageAssets: {
        '*:pantalla': '/quotation-wizard/_generic/pantalla.svg',
      },
      failedPaths: {},
    })

    expect(source.resolvedPath).toBe('/quotation-wizard/_generic/pantalla.svg')
    expect(source.imageSrc).toBe('/quotation-wizard/_generic/pantalla.svg')
  })

  it('expone estado runtime-fallback cuando falla el path principal', () => {
    const source = resolveWizardAsset({
      model: 'iPhone 13',
      step: 'bateria',
      imageAssets: {},
      failedPaths: {
        '/quotation-wizard/iphone-13/bateria.svg': true,
      },
    })

    expect(source.imageSrc).toBe('/quotation-wizard/_generic/bateria.svg')
    expect(source.sourceType).toBe('runtime-fallback')
  })

  it('normaliza la clave de assets para que el modelo * alimente generic:{step}', () => {
    expect(createWizardAssetLookupKey('*', 'pantalla')).toBe('generic:pantalla')
    expect(createWizardAssetLookupKey('iPhone 13', 'modelo')).toBe('iphone-13:modelo')
  })
})
