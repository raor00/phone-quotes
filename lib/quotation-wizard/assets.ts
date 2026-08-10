type StepKey =
  | 'modelo'
  | 'capacidad'
  | 'bateria'
  | 'face_id'
  | 'pantalla'
  | 'historial_piezas'
  | 'pantalla_cambiada'
  | 'detalles_fisicos'
  | 'caja_original'

type ImageAssetsMap = Record<string, string>
type FailedAssetsMap = Record<string, true>

export type WizardAssetSourceType =
  | 'model-specific'
  | 'configured-generic'
  | 'path-derived'
  | 'runtime-fallback'

function modelSlug(model: string) {
  const normalized = model
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

  return normalized || 'generic'
}

export function normalizeWizardAssetModel(model: string) {
  const slug = modelSlug(model || 'generic')
  return slug === '*' ? 'generic' : slug
}

export function createWizardAssetLookupKey(model: string, step: string) {
  return `${normalizeWizardAssetModel(model)}:${step}`
}

export function resolveWizardAsset({
  model,
  step,
  imageAssets,
  failedPaths,
}: {
  model: string
  step: StepKey
  imageAssets?: ImageAssetsMap
  failedPaths?: FailedAssetsMap
}) {
  const slug = normalizeWizardAssetModel(model || 'generic')
  const specific = imageAssets?.[`${slug}:${step}`]
  const generic = imageAssets?.[`generic:${step}`] ?? imageAssets?.[`*:${step}`] ?? imageAssets?.[`:${step}`]
  const resolvedPath = specific ?? generic ?? `/quotation-wizard/${slug}/${step}.svg`
  const fallbackPath = `/quotation-wizard/_generic/${step}.svg`
  const sourceType: WizardAssetSourceType = specific
    ? 'model-specific'
    : generic
      ? 'configured-generic'
      : 'path-derived'

  const imageSrc = failedPaths?.[resolvedPath]
    ? `/quotation-wizard/_generic/${step}.svg`
    : resolvedPath

  return {
    resolvedPath,
    imageSrc,
    sourceType: failedPaths?.[resolvedPath] ? 'runtime-fallback' as const : sourceType,
    fallbackPath,
  }
}
