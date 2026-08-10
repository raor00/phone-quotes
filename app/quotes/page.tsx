'use client'

import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import { Sidebar } from '@/components/erp/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { useAuth } from '@/lib/auth-context'
import { useStore } from '@/lib/store-context'
import { getLocalDateString } from '@/lib/utils'
import {
  quotationDefaultSalePrice,
  quotationDefaultReceivePrice,
  quotationModels,
  defaultQuotationFaults,
  type QuotationFaults,
} from '@/lib/quotation-utils'
import { printQuotation } from '@/lib/quotation-template'
import type { QuotationAnswers } from '@/lib/quotation-engine'
import { QuotationWizard } from '@/components/erp/quotation-wizard'
import { createSocialAnalysisCacheKey } from '@/lib/social-quotation'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Loader2, Printer, WandSparkles } from 'lucide-react'
import { quotationApi } from '@/lib/api/quotation-client'
import {
  listQuotationImageAssetsResponseSchema,
  listQuotationsResponseSchema,
  type ParseSocialResponse,
  type QuotationEngineResultDto,
  type QuotationImageAssetDto,
  type QuotationRecordDto,
} from '@/lib/api/contracts'
import { ApiErrorBoundary } from '@/components/quotes/api-error-boundary'
import { ModeSwitcher, type QuotationMode } from '@/components/quotes/mode-switcher'
import { RecentQuotations } from '@/components/quotes/recent-quotations'
import { createWizardAssetLookupKey } from '@/lib/quotation-wizard/assets'

const gbOptions = [64, 128, 256, 512, 1024]

const faultLabels: Array<{ key: keyof QuotationFaults; label: string }> = [
  { key: 'pantalla', label: 'Pantalla con falla' },
  { key: 'bateria', label: 'Bateria con falla' },
  { key: 'faceId', label: 'Face ID con falla' },
  { key: 'camara', label: 'Camara con falla' },
  { key: 'tapaTrasera', label: 'Tapa trasera con dano' },
  { key: 'botones', label: 'Botones con falla' },
  { key: 'parlantesMic', label: 'Parlantes / Microfono con falla' },
  { key: 'puertoCarga', label: 'Puerto de carga con falla' },
  { key: 'senal', label: 'Problema de senal/red' },
  { key: 'danoAgua', label: 'Dano por agua' },
  { key: 'noEnciende', label: 'Equipo no enciende' },
]

const fetchRecent = async () => {
  const response = await quotationApi.listRecent(20)
  return listQuotationsResponseSchema.parse(response).quotations
}

const fetchQuotationImageAssets = async () => {
  const response = await quotationApi.listImageAssets().catch(() => ({ assets: [] }))
  return listQuotationImageAssetsResponseSchema.parse(response).assets
}

const SOCIAL_CACHE_STORAGE_KEY = 'phone-quotes-social-analysis-cache-v1'
const SOCIAL_RECENT_MODELS_KEY = 'phone-quotes-social-recent-models-v1'

type SocialPreview = ParseSocialResponse['parsed']

const initialCalculation: QuotationEngineResultDto = {
  perfectReceive: 0,
  totalDeduction: 0,
  receivePrice: 0,
  score: 0,
  breakdown: [],
}

function readSocialCache(): Record<string, SocialPreview> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(SOCIAL_CACHE_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, SocialPreview>) : {}
  } catch {
    return {}
  }
}

function writeSocialCache(key: string, value: SocialPreview) {
  if (typeof window === 'undefined' || !key) return
  const next = readSocialCache()
  next[key] = value
  const entries = Object.entries(next).slice(-25)
  window.localStorage.setItem(SOCIAL_CACHE_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)))
}

function pushRecentModel(model: string) {
  if (typeof window === 'undefined' || !model) return
  try {
    const raw = window.localStorage.getItem(SOCIAL_RECENT_MODELS_KEY)
    const current = raw ? (JSON.parse(raw) as string[]) : []
    const next = [model, ...current.filter((item) => item !== model)].slice(0, 6)
    window.localStorage.setItem(SOCIAL_RECENT_MODELS_KEY, JSON.stringify(next))
  } catch {
    // ignore local learning failures
  }
}

function readRecentLearnedModels() {
  if (typeof window === 'undefined') return [] as string[]
  try {
    const raw = window.localStorage.getItem(SOCIAL_RECENT_MODELS_KEY)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

function sanitizeQuotationAnswers(input: QuotationAnswers): QuotationAnswers {
  const next: QuotationAnswers = {}
  if (input.faceIdFunciona !== undefined) next.faceIdFunciona = input.faceIdFunciona
  if (input.historialPiezaCambiada !== undefined) next.historialPiezaCambiada = input.historialPiezaCambiada
  if (input.pantallaCambiada !== undefined) next.pantallaCambiada = input.pantallaCambiada
  if (input.cajaOriginal !== undefined) next.cajaOriginal = input.cajaOriginal
  if (input.detallesFisicos !== undefined) next.detallesFisicos = input.detallesFisicos
  return next
}

export default function QuotesPage() {
  const { user } = useAuth()
  const { effectiveStore } = useStore()
  const [loadingSave, setLoadingSave] = useState(false)
  const [loadingRef, setLoadingRef] = useState(false)
  const [mode, setMode] = useState<QuotationMode>('wizard')
  const [wizardFullscreen, setWizardFullscreen] = useState(true)
  const [socialText, setSocialText] = useState('')
  const [socialWarnings, setSocialWarnings] = useState<string[]>([])
  const [socialMissing, setSocialMissing] = useState<string[]>([])
  const [socialLoading, setSocialLoading] = useState(false)
  const [socialPreview, setSocialPreview] = useState<SocialPreview | null>(null)
  const [socialCacheStatus, setSocialCacheStatus] = useState<string>('')
  const [saveFeedback, setSaveFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)
  const [recentLearnedModels, setRecentLearnedModels] = useState<string[]>(readRecentLearnedModels)
  const [calcLoading, setCalcLoading] = useState(false)
  const [calcError, setCalcError] = useState<string | null>(null)
  const [calc, setCalc] = useState<QuotationEngineResultDto>(initialCalculation)
  const [quotationAnswers, setQuotationAnswers] = useState<QuotationAnswers>({
    cajaOriginal: null,
  })

  const [formData, setFormData] = useState({
    fecha: getLocalDateString(),
    cliente_nombre: '',
    cliente_cedula: '',
    vendedor_nombre: user?.nombre || '',
    imei: '',
    modelo: '',
    gb: '128',
    bateria: '100',
    precio_venta_referencia: '',
    observaciones: '',
  })
  const [faults, setFaults] = useState<QuotationFaults>(defaultQuotationFaults)

  const { data: recent, mutate } = useSWR('quotations-recent', fetchRecent)
  const { data: imageAssetsData } = useSWR('quotations-image-assets', fetchQuotationImageAssets)

  const imageAssetsMap = useMemo(() => {
    const map: Record<string, string> = {}
    for (const asset of (imageAssetsData ?? []) as QuotationImageAssetDto[]) {
      map[createWizardAssetLookupKey(asset.model, asset.question_key)] = asset.asset_path
    }
    return map
  }, [imageAssetsData])

  const salePrice = Number.parseFloat(formData.precio_venta_referencia) || 0
  const batteryPercent = Number.parseInt(formData.bateria || '0', 10) || 0
  const hasCalculationInput = Boolean(formData.modelo) && salePrice > 0
  const calcResult = hasCalculationInput ? calc : initialCalculation
  const calcResultLoading = hasCalculationInput ? calcLoading : false
  const calcResultError = hasCalculationInput ? calcError : null
  const previewVisible = socialText.trim().length > 0 ? socialPreview : null
  const cacheStatusVisible = socialText.trim().length > 0 ? socialCacheStatus : ''

  useEffect(() => {
    if (!formData.modelo || salePrice <= 0) return

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setCalcLoading(true)
      setCalcError(null)

      try {
        const response = await quotationApi.calculate({
          model: formData.modelo,
          salePrice,
          batteryPercent,
          faults,
          answers: quotationAnswers,
          wizard: {
            gb: formData.gb,
            observaciones: formData.observaciones,
            step: mode,
          },
        })

        if (!controller.signal.aborted) {
          setCalc(response.result)
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setCalcError(error instanceof Error ? error.message : 'No se pudo calcular la cotización')
        }
      } finally {
        if (!controller.signal.aborted) {
          setCalcLoading(false)
        }
      }
    }, 250)

    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [batteryPercent, faults, formData.gb, formData.modelo, formData.observaciones, mode, quotationAnswers, salePrice])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const isMobile = window.matchMedia('(max-width: 767px)').matches
    if (mode === 'wizard' && wizardFullscreen && isMobile) {
      const original = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = original
      }
    }
    return
  }, [mode, wizardFullscreen])

  const loadReferencePrice = async (model: string) => {
    if (!model) return
    setLoadingRef(true)
    try {
      const gb = Number.parseInt(formData.gb || '0', 10)
      const response = await quotationApi.getReferencePrice(
        Number.isFinite(gb) && gb > 0
          ? { model, gb }
          : { model }
      )

      const avg = typeof response.averagePrice === 'number'
        ? response.averagePrice
        : quotationDefaultSalePrice[model] || 0

      setFormData((prev) => ({ ...prev, precio_venta_referencia: avg.toFixed(2) }))
    } catch {
      const fallback = quotationDefaultSalePrice[model] || 0
      setFormData((prev) => ({ ...prev, precio_venta_referencia: fallback.toFixed(2) }))
    } finally {
      setLoadingRef(false)
    }
  }

  const requiredReady =
    formData.cliente_nombre.trim().length > 0 &&
    formData.cliente_cedula.trim().length > 0 &&
    formData.vendedor_nombre.trim().length > 0 &&
    /^\d{15}$/.test(formData.imei.trim()) &&
    formData.modelo.trim().length > 0 &&
    Number.parseInt(formData.gb || '0', 10) > 0 &&
    batteryPercent >= 0 &&
    batteryPercent <= 100 &&
    salePrice > 0

  const modeSwitchLocked = loadingSave || socialLoading

  const handleModeChange = (nextMode: QuotationMode) => {
    setMode(nextMode)
    if (nextMode === 'wizard') {
      setWizardFullscreen(true)
      return
    }
    setWizardFullscreen(false)
  }

  const handleAnalyzeSocial = async () => {
    const trimmed = socialText.trim()
    if (!trimmed) {
      toast.error('Pega el formulario de redes antes de analizar')
      return
    }

    setSocialLoading(true)
    try {
      const cacheKey = createSocialAnalysisCacheKey(trimmed)
      const cached = readSocialCache()[cacheKey]
      const parsed = cached ?? (await quotationApi.parseSocial({ text: trimmed })).parsed

      if (cached) {
        setSocialCacheStatus('Aprendizaje local reutilizado para acelerar el análisis.')
      } else {
        writeSocialCache(cacheKey, parsed)
        setSocialCacheStatus('Análisis API completado y cacheado localmente para consultas repetidas.')
      }

      setSocialPreview(parsed)
      const fields = parsed.fields || {}

      setSocialWarnings(parsed.warnings || [])
      setSocialMissing(parsed.missing || [])

      if (typeof fields.modelo === 'string' && fields.modelo) {
        setFormData((prev) => ({ ...prev, modelo: fields.modelo as string }))
        await loadReferencePrice(fields.modelo as string)
        pushRecentModel(fields.modelo as string)
        setRecentLearnedModels((prev) => [fields.modelo as string, ...prev.filter((item) => item !== fields.modelo)].slice(0, 6))
      }

      setFormData((prev) => ({
        ...prev,
        gb: typeof fields.gb === 'number' ? String(fields.gb) : prev.gb,
        bateria: typeof fields.bateria === 'number' ? String(fields.bateria) : prev.bateria,
        observaciones:
          typeof fields.detallesFisicos === 'string' && fields.detallesFisicos
            ? String(fields.detallesFisicos)
            : prev.observaciones,
      }))

      setQuotationAnswers((prev) => {
        const merged: QuotationAnswers = {
          ...prev,
        }

        if (typeof fields.faceIdFunciona === 'boolean') merged.faceIdFunciona = fields.faceIdFunciona
        if (typeof fields.historialPiezaCambiada === 'boolean') merged.historialPiezaCambiada = fields.historialPiezaCambiada
        if (typeof fields.pantallaCambiada === 'boolean') merged.pantallaCambiada = fields.pantallaCambiada
        if (typeof fields.cajaOriginal === 'boolean' || fields.cajaOriginal === null) merged.cajaOriginal = fields.cajaOriginal
        if (typeof fields.detallesFisicos === 'string') merged.detallesFisicos = fields.detallesFisicos

        return sanitizeQuotationAnswers(merged)
      })

      setFaults((prev) => {
        return {
          ...prev,
          ...parsed.faults,
        }
      })

      toast.success('Formulario analizado. Revisa y ajusta antes de guardar.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al analizar el formulario de redes')
    } finally {
      setSocialLoading(false)
    }
  }

  const handleApplyWizard = async (input: {
    modelo: string
    gb: string
    bateria: string
    faults: QuotationFaults
    answers: QuotationAnswers
    observaciones: string
  }) => {
    setFormData((prev) => ({
      ...prev,
      modelo: input.modelo,
      gb: input.gb,
      bateria: input.bateria,
      observaciones: input.observaciones || prev.observaciones,
    }))
    setFaults(input.faults)
    setQuotationAnswers((prev) => sanitizeQuotationAnswers({ ...prev, ...input.answers }))
    await loadReferencePrice(input.modelo)
    setWizardFullscreen(false)
    setMode('manual')
    toast.success('Wizard aplicado al formulario manual para revisar, imprimir o guardar')
  }

  const handlePrintCurrent = () => {
    if (!requiredReady) {
      toast.error('Completa todos los campos obligatorios antes de imprimir')
      return
    }
    if (calcResultLoading) {
      toast.error('Espera a que termine el cálculo API antes de imprimir')
      return
    }
    if (calcResultError) {
      toast.error('No se puede imprimir mientras falle el cálculo API')
      return
    }

    printQuotation({
      clienteNombre: formData.cliente_nombre.trim(),
      clienteCedula: formData.cliente_cedula.trim(),
      vendedorNombre: formData.vendedor_nombre.trim(),
      imei: formData.imei.trim(),
      modelo: formData.modelo,
      gb: Number.parseInt(formData.gb, 10),
      bateria: batteryPercent,
      fecha: formData.fecha,
      precioVentaReferencia: salePrice,
      precioBaseRecepcion: calcResult.perfectReceive,
      totalDescuento: calcResult.totalDeduction,
      precioFinalRecepcion: calcResult.receivePrice,
      puntaje: calcResult.score,
      fallas: faults,
      answers: quotationAnswers as Record<string, string | number | boolean | null | undefined>,
      ruleBreakdown: calcResult.breakdown as Array<{ notes?: string | null; question_key: string; deduction_amount: number }>,
      ...(formData.observaciones.trim() ? { observaciones: formData.observaciones.trim() } : {}),
    })
  }

  const handleSave = async () => {
    if (!requiredReady) {
      toast.error('Completa todos los campos obligatorios')
      setSaveFeedback({ tone: 'error', message: 'Completa todos los campos obligatorios' })
      return
    }
    if (calcResultError) {
      toast.error('No se puede guardar mientras falle el cálculo API')
      setSaveFeedback({ tone: 'error', message: 'No se puede guardar mientras falle el cálculo API' })
      return
    }

    setLoadingSave(true)
    setSaveFeedback(null)
    try {
      const payload = {
        fecha: formData.fecha,
        cliente_nombre: formData.cliente_nombre.trim(),
        cliente_cedula: formData.cliente_cedula.trim(),
        vendedor_nombre: formData.vendedor_nombre.trim(),
        tienda: user?.tienda_asignada || effectiveStore || 'Manzana Usada',
        imei: formData.imei.trim(),
        modelo: formData.modelo,
        gb: Number.parseInt(formData.gb, 10),
        bateria: batteryPercent,
        precio_venta_referencia: Number(salePrice.toFixed(2)),
        precio_recepcion: Number(calcResult.receivePrice.toFixed(2)),
        puntaje: Number(calcResult.score.toFixed(1)),
        detalles: {
          fallas: faults,
          answers: quotationAnswers,
          rule_breakdown: calcResult.breakdown,
          precio_base_recepcion: calcResult.perfectReceive,
          descuento_total: calcResult.totalDeduction,
        },
        observaciones: formData.observaciones.trim() || null,
      }

      const response = await quotationApi.create(payload)
      toast.success(`Cotizacion guardada (ID ${response.quotationId.slice(0, 8)})`)
      setSaveFeedback({ tone: 'success', message: `Cotización guardada para ${payload.cliente_nombre}` })
      await mutate()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al guardar cotizacion')
      setSaveFeedback({ tone: 'error', message: error instanceof Error ? error.message : 'Error al guardar cotizacion' })
    } finally {
      setLoadingSave(false)
    }
  }

  const printRow = (row: QuotationRecordDto) => {
    const details = ((row.detalles || {}) as unknown) as {
      fallas?: QuotationFaults
      precio_base_recepcion?: number
      descuento_total?: number
      answers?: Record<string, string | number | boolean | null | undefined>
      rule_breakdown?: Array<{ notes?: string | null; question_key: string; deduction_amount: number }>
    }
    printQuotation({
      clienteNombre: row.cliente_nombre,
      clienteCedula: row.cliente_cedula,
      vendedorNombre: row.vendedor_nombre,
      imei: row.imei,
      modelo: row.modelo,
      gb: row.gb,
      bateria: row.bateria,
      fecha: row.fecha,
      precioVentaReferencia: Number(row.precio_venta_referencia),
      precioBaseRecepcion: Number(details.precio_base_recepcion || Number(row.precio_venta_referencia) * 0.5),
      totalDescuento: Number(details.descuento_total || 0),
      precioFinalRecepcion: Number(row.precio_recepcion),
      puntaje: Number(row.puntaje),
      fallas: details.fallas || defaultQuotationFaults,
      ...(row.observaciones ? { observaciones: row.observaciones } : {}),
      ...(details.answers ? { answers: details.answers } : {}),
      ...(details.rule_breakdown ? { ruleBreakdown: details.rule_breakdown } : {}),
    })
  }

  return (
    <div className='min-h-screen liquid-bg overflow-x-hidden'>
      <Sidebar />
      <Toaster position='top-right' closeButton />
      <main className='mx-auto w-full max-w-7xl pt-6 px-4 pb-8 lg:px-8 lg:pb-8 space-y-6 overflow-x-hidden'>
        <div className='min-w-0 rounded-3xl border border-border/50 bg-white/80 p-5 shadow-soft backdrop-blur sm:p-6'>
          <div className='flex flex-col gap-3 md:flex-row md:items-end md:justify-between'>
            <div>
              <h1 className='text-2xl lg:text-3xl font-bold text-foreground'>Quotes</h1>
              <p className='text-muted-foreground mt-1 text-sm lg:text-base'>
                Valora equipos recibidos y genera formato de cotizacion imprimible.
              </p>
              <p data-testid='store-scope-indicator' className='mt-1 text-xs text-muted-foreground'>
                Store scope: {user?.tienda_asignada_id || 'sin-store-id'}
              </p>
            </div>
            <ModeSwitcher
              mode={mode}
              onModeChange={handleModeChange}
              disabled={modeSwitchLocked}
              stickyClassName='md:static md:top-auto sticky top-2 z-20'
            />
          </div>
        </div>
        <section className='liquid-chart rounded-2xl p-4 sm:p-6 space-y-5'>
          {mode === 'social' && (
            <div className='space-y-3 rounded-2xl border border-border/60 bg-secondary/20 p-4'>
              <Label>Formulario de redes (pegar texto)</Label>
              <Textarea
                data-testid='social-form-text'
                value={socialText}
                onChange={(e) => setSocialText(e.target.value)}
                rows={8}
                className='rounded-xl'
                placeholder='Pega aqui el mensaje del cliente con modelo, GB, bateria, Face ID, etc.'
              />
              <div className='flex flex-wrap gap-2'>
                <Button data-testid='social-analyze-button' type='button' className='rounded-xl w-full sm:w-auto' onClick={handleAnalyzeSocial} disabled={socialLoading}>
                  {socialLoading ? <Loader2 className='h-4 w-4 mr-2 animate-spin' /> : <WandSparkles className='h-4 w-4 mr-2' />}
                  Analizar formulario
                </Button>
              </div>
              {cacheStatusVisible && (
                <div className='rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900'>
                  {cacheStatusVisible}
                </div>
              )}
              {recentLearnedModels.length > 0 && (
                <div className='rounded-xl border border-border/60 bg-background/80 p-3 text-xs text-muted-foreground'>
                  <p className='font-semibold text-foreground'>Modelos aprendidos recientemente</p>
                  <p>{recentLearnedModels.join(' · ')}</p>
                </div>
              )}
              {previewVisible && (
                <div className='grid gap-3 rounded-xl border border-border/60 bg-background/80 p-3 text-xs md:grid-cols-2'>
                  <div className='space-y-1'>
                    <p><span className='font-semibold'>Modelo:</span> {previewVisible.fields.modelo || 'Pendiente'}</p>
                    <p><span className='font-semibold'>Capacidad:</span> {previewVisible.fields.gb ? `${previewVisible.fields.gb} GB` : 'Pendiente'}</p>
                    <p><span className='font-semibold'>Batería:</span> {previewVisible.fields.bateria != null ? `${previewVisible.fields.bateria}%` : 'Pendiente'}</p>
                    <p><span className='font-semibold'>Face ID:</span> {previewVisible.fields.faceIdFunciona == null ? 'Pendiente' : previewVisible.fields.faceIdFunciona ? 'Sí' : 'No'}</p>
                  </div>
                  <div className='space-y-1'>
                    <p><span className='font-semibold'>Caja original:</span> {previewVisible.fields.cajaOriginal == null ? 'Pendiente' : previewVisible.fields.cajaOriginal ? 'Sí' : 'No'}</p>
                    <p><span className='font-semibold'>Pantalla con falla:</span> {previewVisible.faults.pantalla ? 'Sí, detectada' : 'No detectada'}</p>
                    <p><span className='font-semibold'>Golpes / tapa:</span> {previewVisible.faults.tapaTrasera ? 'Sí, detectado' : 'No detectado'}</p>
                    <p><span className='font-semibold'>Detalles:</span> {previewVisible.fields.detallesFisicos || 'Sin detalle'}</p>
                  </div>
                </div>
              )}
              {socialWarnings.length > 0 && (
                <div className='rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900'>
                  {socialWarnings.map((item, idx) => (
                    <p key={`warn-${idx}`}>- {item}</p>
                  ))}
                </div>
              )}
              {socialMissing.length > 0 && (
                <div className='rounded-xl border border-blue-300 bg-blue-50 p-3 text-xs text-blue-900'>
                  <p className='font-semibold'>Campos por completar:</p>
                  <p>{socialMissing.join(', ')}</p>
                </div>
              )}
            </div>
          )}

          {mode === 'wizard' && (
            <div className='space-y-4'>
              <div className='rounded-[2rem] border border-primary/20 bg-gradient-to-r from-primary/10 via-violet-50 to-emerald-50 p-5 shadow-soft'>
                <div className='flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between'>
                  <div>
                    <p className='text-xs font-semibold uppercase tracking-[0.2em] text-primary'>Modo guiado</p>
                    <h3 className='mt-2 text-2xl font-semibold text-foreground'>Wizard dinámico separado del formulario manual</h3>
                    <p className='mt-2 max-w-2xl text-sm text-muted-foreground'>Aquí no llenas la planilla completa. Aquí evalúas el equipo paso a paso con cards, resumen vivo y estimación inmediata. Cuando termines, el wizard aplica todo al formulario operativo.</p>
                  </div>
                  <div className='grid grid-cols-1 gap-2 text-xs sm:grid-cols-3'>
                    <span className='rounded-full bg-white/80 px-3 py-2 font-medium text-slate-700'>1 pregunta por card</span>
                    <span className='rounded-full bg-white/80 px-3 py-2 font-medium text-slate-700'>precio en vivo</span>
                    <span className='rounded-full bg-white/80 px-3 py-2 font-medium text-slate-700'>aplica al formulario al final</span>
                  </div>
                </div>
              </div>

              <ApiErrorBoundary title='El wizard de cotización falló al renderizar'>
                <QuotationWizard
                  onApply={handleApplyWizard}
                  imageAssets={imageAssetsMap}
                  mobileFullscreen={wizardFullscreen}
                  onExit={() => setWizardFullscreen(false)}
                />
              </ApiErrorBoundary>

              <div className='rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700'>
                <p className='font-semibold text-foreground'>¿Qué pasa cuando terminas el wizard?</p>
                <p className='mt-1'>El wizard carga modelo, memoria, batería, respuestas y fallas en el formulario manual para que puedas imprimir o guardar la cotización sin volver a escribir todo.</p>
              </div>
            </div>
          )}

          {mode !== 'wizard' && (
          <ApiErrorBoundary title='El panel operativo de cotizaciones falló al renderizar'>
          <>
          <div className='rounded-2xl border border-slate-200 bg-slate-50 p-4'>
            <p className='text-xs font-semibold uppercase tracking-[0.18em] text-slate-600'>Modo operativo</p>
            <h2 className='mt-2 text-lg font-semibold text-foreground'>{mode === 'manual' ? 'Formulario manual para personal de tienda' : 'Pegado de formulario desde redes sociales'}</h2>
            <p className='mt-1 text-sm text-muted-foreground'>Aquí ves y editas la planilla completa. El wizard queda como experiencia guiada al inicio, mientras este modo sirve para revisión, corrección, impresión y guardado final.</p>
          </div>

          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            <div className='space-y-2'>
              <Label>Fecha</Label>
              <Input value={formData.fecha} readOnly className='rounded-xl' />
            </div>
            <div className='space-y-2'>
              <Label>Nombre del cliente *</Label>
              <Input
                value={formData.cliente_nombre}
                onChange={(e) => setFormData({ ...formData, cliente_nombre: e.target.value })}
                className='rounded-xl'
              />
            </div>
            <div className='space-y-2'>
              <Label>Cedula *</Label>
              <Input
                value={formData.cliente_cedula}
                onChange={(e) => setFormData({ ...formData, cliente_cedula: e.target.value })}
                className='rounded-xl'
              />
            </div>
          </div>

          <div className='grid grid-cols-1 md:grid-cols-4 gap-4'>
            <div className='space-y-2'>
              <Label>Vendedor *</Label>
              <Input
                value={formData.vendedor_nombre}
                onChange={(e) => setFormData({ ...formData, vendedor_nombre: e.target.value })}
                className='rounded-xl'
              />
            </div>
            <div className='space-y-2'>
              <Label>IMEI *</Label>
              <Input
                value={formData.imei}
                onChange={(e) => setFormData({ ...formData, imei: e.target.value.replace(/\D/g, '').slice(0, 15) })}
                className='rounded-xl font-mono'
                placeholder='15 digitos'
                inputMode='numeric'
                maxLength={15}
              />
            </div>
            <div className='space-y-2'>
              <Label>Modelo *</Label>
              <select
                value={formData.modelo}
                onChange={(e) => {
                  const value = e.target.value
                  setFormData({ ...formData, modelo: value })
                  void loadReferencePrice(value)
                }}
                className='rounded-xl'
                style={{ width: '100%', minHeight: 42, borderRadius: 12, border: '1px solid #d1d5db', padding: '0.65rem 0.8rem', background: '#fff' }}
              >
                <option value=''>Selecciona modelo</option>
                {quotationModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className='space-y-2'>
              <Label>Capacidad *</Label>
              <select
                value={formData.gb}
                onChange={(e) => setFormData({ ...formData, gb: e.target.value })}
                className='rounded-xl'
                style={{ width: '100%', minHeight: 42, borderRadius: 12, border: '1px solid #d1d5db', padding: '0.65rem 0.8rem', background: '#fff' }}
              >
                {gbOptions.map((gb) => (
                  <option key={gb} value={String(gb)}>{gb === 1024 ? '1 TB' : `${gb} GB`}</option>
                ))}
              </select>
            </div>
          </div>

          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            <div className='space-y-2'>
              <Label>% Bateria *</Label>
              <Input
                type='number'
                min='0'
                max='100'
                value={formData.bateria}
                onChange={(e) => setFormData({ ...formData, bateria: e.target.value })}
                className='rounded-xl'
              />
            </div>
            <div className='space-y-2'>
              <Label>Precio venta referencia ($) *</Label>
              <div className='relative'>
                <Input
                  type='number'
                  min='0'
                  step='0.01'
                  value={formData.precio_venta_referencia}
                  onChange={(e) => setFormData({ ...formData, precio_venta_referencia: e.target.value })}
                  className='rounded-xl'
                />
                {loadingRef && <Loader2 className='absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground' />}
              </div>
            </div>
            <div className='space-y-2'>
              <Label>Puntaje estimado</Label>
              <div className='relative'>
                <Input readOnly className='rounded-xl font-semibold' value={`${calcResult.score}/10`} />
                {calcResultLoading && (
                  <span role='status' aria-label='Calculando cotización' className='absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2'>
                    <Loader2 className='h-4 w-4 animate-spin text-muted-foreground' />
                  </span>
                )}
              </div>
            </div>
          </div>

          {formData.modelo && (
            <p className='text-xs text-muted-foreground'>
              Valor 10/10 de referencia para {formData.modelo}: $
              {(quotationDefaultReceivePrice[formData.modelo] || calcResult.perfectReceive).toFixed(2)}. Entre 83% y 100% de bateria no se aplica descuento por bateria.
            </p>
          )}

          <div className='space-y-2'>
            <Label>Pruebas / Fallas detectadas</Label>
            <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-xl border border-border/50 p-3 bg-secondary/20'>
              {faultLabels.map((item) => (
                <div key={item.key} className='flex items-center gap-2'>
                  <Checkbox
                    id={`fault-${item.key}`}
                    checked={faults[item.key]}
                    onCheckedChange={(checked) => setFaults((prev) => ({ ...prev, [item.key]: checked === true }))}
                  />
                  <Label htmlFor={`fault-${item.key}`} className='text-sm cursor-pointer'>{item.label}</Label>
                </div>
              ))}
            </div>
          </div>

          <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
            <div className='space-y-2'>
                <Label>Face ID en funcionamiento</Label>
                <select
                  value={quotationAnswers.faceIdFunciona == null ? 'nd' : quotationAnswers.faceIdFunciona ? 'si' : 'no'}
                  onChange={(e) => {
                    setQuotationAnswers((prev) => {
                      const next: QuotationAnswers = { ...prev }
                      if (e.target.value === 'nd') {
                        delete next.faceIdFunciona
                      } else {
                        next.faceIdFunciona = e.target.value === 'si'
                      }
                      return sanitizeQuotationAnswers(next)
                    })
                  }}
                  className='rounded-xl'
                style={{ width: '100%', minHeight: 42, borderRadius: 12, border: '1px solid #d1d5db', padding: '0.65rem 0.8rem', background: '#fff' }}
              >
                <option value='nd'>No definido</option>
                <option value='si'>Si</option>
                <option value='no'>No</option>
              </select>
            </div>
            <div className='space-y-2'>
              <Label>Posee caja original</Label>
              <select
                value={quotationAnswers.cajaOriginal == null ? 'nd' : quotationAnswers.cajaOriginal ? 'si' : 'no'}
                onChange={(e) => setQuotationAnswers((prev) => ({ ...prev, cajaOriginal: e.target.value === 'nd' ? null : e.target.value === 'si' }))}
                className='rounded-xl'
                style={{ width: '100%', minHeight: 42, borderRadius: 12, border: '1px solid #d1d5db', padding: '0.65rem 0.8rem', background: '#fff' }}
              >
                <option value='nd'>No definido</option>
                <option value='si'>Si</option>
                <option value='no'>No</option>
              </select>
              {quotationAnswers.cajaOriginal == null && (
                <p className='text-xs text-amber-700'>Falta confirmar si posee caja original.</p>
              )}
            </div>
          </div>

          <div className='space-y-2'>
            <Label>Observaciones</Label>
            <Textarea
              data-testid='quote-observaciones'
              value={formData.observaciones}
              onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
              rows={2}
              className='rounded-xl'
              placeholder='Notas adicionales de evaluacion'
            />
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4'>
            <div>
              <p className='text-xs text-emerald-700 uppercase'>Base 10/10</p>
              <p className='text-xl font-bold text-foreground'>${calcResult.perfectReceive.toFixed(2)}</p>
            </div>
            <div>
              <p className='text-xs text-amber-700 uppercase'>Descuentos</p>
              <p className='text-xl font-bold text-amber-700'>-${calcResult.totalDeduction.toFixed(2)}</p>
            </div>
            <div>
              <p className='text-xs text-emerald-700 uppercase'>Precio a recibir</p>
              <p className='text-xl font-bold text-emerald-700'>${calcResult.receivePrice.toFixed(2)}</p>
            </div>
          </div>

          {calcResultError && (
            <div className='rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900'>
              <p className='font-semibold'>Error de cálculo API</p>
              <p>{calcResultError}</p>
            </div>
          )}

          {saveFeedback && (
            <div
              data-testid='quote-save-feedback'
              className={saveFeedback.tone === 'success'
                ? 'rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900'
                : 'rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900'}
            >
              {saveFeedback.message}
            </div>
          )}

          {calcResult.breakdown.length > 0 && (
            <div className='rounded-xl border border-border/60 bg-secondary/20 p-3'>
              <p className='text-xs font-semibold text-foreground mb-2'>Desglose de deducciones</p>
              <div className='space-y-1'>
                {calcResult.breakdown.map((item, idx) => (
                  <p key={`${item.question_key}-${idx}`} className='text-xs text-muted-foreground'>
                    {item.notes || item.question_key}: -${item.deduction_amount.toFixed(2)}
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className='flex flex-wrap items-center justify-end gap-2'>
            <Button type='button' variant='outline' className='rounded-xl' onClick={handlePrintCurrent} disabled={!requiredReady || calcResultLoading || Boolean(calcResultError)}>
              <Printer className='h-4 w-4 mr-2' />
              Imprimir cotizacion
            </Button>
            <Button data-testid='quote-save-button' type='button' className='rounded-xl' onClick={handleSave} disabled={loadingSave || !requiredReady || calcResultLoading || Boolean(calcResultError)}>
              {loadingSave && <Loader2 className='h-4 w-4 mr-2 animate-spin' />}
              Guardar cotizacion
            </Button>
          </div>
          </>
          </ApiErrorBoundary>
          )}
        </section>

        <RecentQuotations recent={recent ?? []} onPrint={printRow} />
      </main>
    </div>
  )
}
