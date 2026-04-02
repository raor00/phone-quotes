'use client'

import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import { Sidebar } from '@/components/erp/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth-context'
import { useStore } from '@/lib/store-context'
import { getLocalDateString, normalizeStoreName } from '@/lib/utils'
import type { Quotation, QuotationRule, QuotationImageAsset } from '@/lib/types'
import {
  quotationDefaultSalePrice,
  quotationDefaultReceivePrice,
  quotationModels,
  defaultQuotationFaults,
  type QuotationFaults,
} from '@/lib/quotation-utils'
import { printQuotation } from '@/lib/quotation-template'
import { calculateQuotationWithRules, type QuotationAnswers } from '@/lib/quotation-engine'
import { QuotationWizard } from '@/components/erp/quotation-wizard'
import { analyzeSocialQuotation, createSocialAnalysisCacheKey } from '@/lib/social-quotation'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { FileText, Loader2, Printer, WandSparkles } from 'lucide-react'

const gbOptions = [64, 128, 256, 512, 1024]

type QuotationMode = 'manual' | 'social' | 'wizard'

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
  const supabase = createClient()
  const { data, error } = await supabase
    .from('quotations')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return ((data ?? []) as unknown) as Quotation[]
}

const fetchQuotationRules = async () => {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('quotation_rules')
    .select('*')
    .eq('active', true)
    .order('priority', { ascending: true })
  if (error) return [] as QuotationRule[]
  return ((data ?? []) as unknown) as QuotationRule[]
}

const fetchQuotationImageAssets = async () => {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('quotation_image_assets')
    .select('*')
    .eq('active', true)
  if (error) return [] as QuotationImageAsset[]
  return ((data ?? []) as unknown) as QuotationImageAsset[]
}

function modelSlug(model: string) {
  return model
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

const SOCIAL_CACHE_STORAGE_KEY = 'phone-quotes-social-analysis-cache-v1'
const SOCIAL_RECENT_MODELS_KEY = 'phone-quotes-social-recent-models-v1'

type SocialPreview = ReturnType<typeof analyzeSocialQuotation>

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

export default function QuotesPage() {
  const { user } = useAuth()
  const { effectiveStore } = useStore()
  const [loadingSave, setLoadingSave] = useState(false)
  const [loadingRef, setLoadingRef] = useState(false)
  const [mode, setMode] = useState<QuotationMode>('manual')
  const [wizardFullscreen, setWizardFullscreen] = useState(true)
  const [socialText, setSocialText] = useState('')
  const [socialWarnings, setSocialWarnings] = useState<string[]>([])
  const [socialMissing, setSocialMissing] = useState<string[]>([])
  const [socialLoading, setSocialLoading] = useState(false)
  const [socialPreview, setSocialPreview] = useState<SocialPreview | null>(null)
  const [socialCacheStatus, setSocialCacheStatus] = useState<string>('')
  const [recentLearnedModels, setRecentLearnedModels] = useState<string[]>([])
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
  const { data: rulesData } = useSWR('quotations-rules', fetchQuotationRules)
  const { data: imageAssetsData } = useSWR('quotations-image-assets', fetchQuotationImageAssets)

  const imageAssetsMap = useMemo(() => {
    const map: Record<string, string> = {}
    for (const asset of imageAssetsData ?? []) {
      map[`${modelSlug(asset.model)}:${asset.question_key}`] = asset.asset_path
    }
    return map
  }, [imageAssetsData])

  const salePrice = Number.parseFloat(formData.precio_venta_referencia) || 0
  const batteryPercent = Number.parseInt(formData.bateria || '0', 10) || 0
  const calc = useMemo(
    () =>
      calculateQuotationWithRules({
        model: formData.modelo,
        salePrice,
        batteryPercent,
        faults,
        answers: quotationAnswers,
        rules: rulesData,
      }),
    [formData.modelo, salePrice, batteryPercent, faults, quotationAnswers, rulesData]
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = window.localStorage.getItem(SOCIAL_RECENT_MODELS_KEY)
      setRecentLearnedModels(raw ? (JSON.parse(raw) as string[]) : [])
    } catch {
      setRecentLearnedModels([])
    }
  }, [])

  useEffect(() => {
    const trimmed = socialText.trim()
    if (!trimmed) {
      setSocialPreview(null)
      setSocialCacheStatus('')
      return
    }

    const timer = window.setTimeout(() => {
      const cacheKey = createSocialAnalysisCacheKey(trimmed)
      const cached = readSocialCache()[cacheKey]
      if (cached) {
        setSocialPreview(cached)
        setSocialCacheStatus('Aprendizaje local reutilizado para acelerar el análisis.')
        return
      }

      const result = analyzeSocialQuotation(trimmed)
      writeSocialCache(cacheKey, result)
      setSocialPreview(result)
      setSocialCacheStatus('Análisis local preparado. Puedes aplicarlo al formulario al instante.')
    }, 220)

    return () => window.clearTimeout(timer)
  }, [socialText])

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
      const supabase = createClient()
      let query = supabase
        .from('products')
        .select('precio_venta, tienda')
        .eq('modelo', model)
        .limit(60)

      if (user?.role === 'vendedor' && user.tienda_asignada) {
        query = query.eq('tienda', user.tienda_asignada)
      } else if (normalizeStoreName(effectiveStore) !== 'todas') {
        query = query.eq('tienda', effectiveStore)
      }

      const { data, error } = await query
      if (error) throw error

      const prices = (data ?? [])
        .map((p: { precio_venta: number }) => Number(p.precio_venta))
        .filter((p: number) => Number.isFinite(p) && p > 0)

      const avg = prices.length > 0
        ? prices.reduce((acc: number, p: number) => acc + p, 0) / prices.length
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

  const handleAnalyzeSocial = async () => {
    if (!socialText.trim()) {
      toast.error('Pega el formulario de redes antes de analizar')
      return
    }

    setSocialLoading(true)
    try {
      const parsed = socialPreview ?? analyzeSocialQuotation(socialText)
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

      setQuotationAnswers((prev) => ({
        ...prev,
        faceIdFunciona:
          typeof fields.faceIdFunciona === 'boolean' ? (fields.faceIdFunciona as boolean) : prev.faceIdFunciona,
        historialPiezaCambiada:
          typeof fields.historialPiezaCambiada === 'boolean'
            ? (fields.historialPiezaCambiada as boolean)
            : prev.historialPiezaCambiada,
        pantallaCambiada:
          typeof fields.pantallaCambiada === 'boolean'
            ? (fields.pantallaCambiada as boolean)
            : prev.pantallaCambiada,
        cajaOriginal:
          typeof fields.cajaOriginal === 'boolean' || fields.cajaOriginal === null
            ? (fields.cajaOriginal as boolean | null)
            : prev.cajaOriginal,
        detallesFisicos:
          typeof fields.detallesFisicos === 'string' ? (fields.detallesFisicos as string) : prev.detallesFisicos,
      }))

      setFaults((prev) => {
        return {
          ...prev,
          ...parsed.faults,
        }
      })

      toast.success('Formulario analizado. Revisa y ajusta antes de guardar.')
    } catch {
      toast.error('Error al analizar el formulario de redes')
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
    setQuotationAnswers((prev) => ({ ...prev, ...input.answers }))
    await loadReferencePrice(input.modelo)
    toast.success('Wizard aplicado al cálculo')
  }

  const handlePrintCurrent = () => {
    if (!requiredReady) {
      toast.error('Completa todos los campos obligatorios antes de imprimir')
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
      precioBaseRecepcion: calc.perfectReceive,
      totalDescuento: calc.totalDeduction,
      precioFinalRecepcion: calc.receivePrice,
      puntaje: calc.score,
      fallas: faults,
      observaciones: formData.observaciones.trim() || undefined,
      answers: quotationAnswers as Record<string, string | number | boolean | null | undefined>,
      ruleBreakdown: calc.breakdown,
    })
  }

  const handleSave = async () => {
    if (!requiredReady) {
      toast.error('Completa todos los campos obligatorios')
      return
    }
    setLoadingSave(true)
    try {
      const supabase = createClient()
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
        precio_recepcion: Number(calc.receivePrice.toFixed(2)),
        puntaje: Number(calc.score.toFixed(1)),
        detalles: {
          fallas: faults,
          answers: quotationAnswers,
          rule_breakdown: calc.breakdown,
          precio_base_recepcion: calc.perfectReceive,
          descuento_total: calc.totalDeduction,
        },
        observaciones: formData.observaciones.trim() || null,
      }

      const { error } = await supabase.from('quotations').insert(payload)
      if (error) {
        toast.error(`Error al guardar cotizacion: ${error.message}`)
        return
      }
      toast.success('Cotizacion guardada')
      await mutate()
    } catch {
      toast.error('Error al guardar cotizacion')
    } finally {
      setLoadingSave(false)
    }
  }

  const printRow = (row: Quotation) => {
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
      observaciones: row.observaciones || undefined,
      answers: details.answers,
      ruleBreakdown: details.rule_breakdown,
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
            </div>
            <div className='grid grid-cols-2 gap-2 text-xs sm:flex sm:flex-wrap'>
              <span className='rounded-full bg-blue-50 px-3 py-2 font-medium text-blue-700'>Modo social</span>
              <span className='rounded-full bg-emerald-50 px-3 py-2 font-medium text-emerald-700'>Wizard en vivo</span>
              <span className='rounded-full bg-violet-50 px-3 py-2 font-medium text-violet-700'>Aprendizaje local</span>
            </div>
          </div>
        </div>
        <section className='liquid-chart rounded-2xl p-4 sm:p-6 space-y-5'>
          <div className='grid grid-cols-1 gap-2 sm:flex sm:flex-wrap'>
            <Button type='button' variant={mode === 'manual' ? 'default' : 'outline'} className='rounded-xl w-full sm:w-auto' onClick={() => setMode('manual')}>
              Formulario Manual
            </Button>
            <Button type='button' variant={mode === 'social' ? 'default' : 'outline'} className='rounded-xl w-full sm:w-auto' onClick={() => setMode('social')}>
              Pegar Formulario de Redes
            </Button>
            <Button
              type='button'
              variant={mode === 'wizard' ? 'default' : 'outline'}
              className='rounded-xl w-full sm:w-auto'
              onClick={() => {
                setMode('wizard')
                setWizardFullscreen(true)
              }}
            >
              Wizard Dinamico
            </Button>
          </div>

          {mode === 'social' && (
            <div className='space-y-3 rounded-2xl border border-border/60 bg-secondary/20 p-4'>
              <Label>Formulario de redes (pegar texto)</Label>
              <Textarea
                value={socialText}
                onChange={(e) => setSocialText(e.target.value)}
                rows={8}
                className='rounded-xl'
                placeholder='Pega aqui el mensaje del cliente con modelo, GB, bateria, Face ID, etc.'
              />
              <div className='flex flex-wrap gap-2'>
                <Button type='button' className='rounded-xl w-full sm:w-auto' onClick={handleAnalyzeSocial} disabled={socialLoading}>
                  {socialLoading ? <Loader2 className='h-4 w-4 mr-2 animate-spin' /> : <WandSparkles className='h-4 w-4 mr-2' />}
                  Analizar formulario
                </Button>
              </div>
              {socialCacheStatus && (
                <div className='rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900'>
                  {socialCacheStatus}
                </div>
              )}
              {recentLearnedModels.length > 0 && (
                <div className='rounded-xl border border-border/60 bg-background/80 p-3 text-xs text-muted-foreground'>
                  <p className='font-semibold text-foreground'>Modelos aprendidos recientemente</p>
                  <p>{recentLearnedModels.join(' · ')}</p>
                </div>
              )}
              {socialPreview && (
                <div className='grid gap-3 rounded-xl border border-border/60 bg-background/80 p-3 text-xs md:grid-cols-2'>
                  <div className='space-y-1'>
                    <p><span className='font-semibold'>Modelo:</span> {socialPreview.fields.modelo || 'Pendiente'}</p>
                    <p><span className='font-semibold'>Capacidad:</span> {socialPreview.fields.gb ? `${socialPreview.fields.gb} GB` : 'Pendiente'}</p>
                    <p><span className='font-semibold'>Batería:</span> {socialPreview.fields.bateria != null ? `${socialPreview.fields.bateria}%` : 'Pendiente'}</p>
                    <p><span className='font-semibold'>Face ID:</span> {socialPreview.fields.faceIdFunciona == null ? 'Pendiente' : socialPreview.fields.faceIdFunciona ? 'Sí' : 'No'}</p>
                  </div>
                  <div className='space-y-1'>
                    <p><span className='font-semibold'>Caja original:</span> {socialPreview.fields.cajaOriginal == null ? 'Pendiente' : socialPreview.fields.cajaOriginal ? 'Sí' : 'No'}</p>
                    <p><span className='font-semibold'>Pantalla con falla:</span> {socialPreview.faults.pantalla ? 'Sí, detectada' : 'No detectada'}</p>
                    <p><span className='font-semibold'>Golpes / tapa:</span> {socialPreview.faults.tapaTrasera ? 'Sí, detectado' : 'No detectado'}</p>
                    <p><span className='font-semibold'>Detalles:</span> {socialPreview.fields.detallesFisicos || 'Sin detalle'}</p>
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
            <QuotationWizard
              onApply={handleApplyWizard}
              imageAssets={imageAssetsMap}
              mobileFullscreen={wizardFullscreen}
              onExit={() => setWizardFullscreen(false)}
              rules={rulesData}
            />
          )}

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
              <Input readOnly className='rounded-xl font-semibold' value={`${calc.score}/10`} />
            </div>
          </div>

          {formData.modelo && (
            <p className='text-xs text-muted-foreground'>
              Valor 10/10 de referencia para {formData.modelo}: $
              {(quotationDefaultReceivePrice[formData.modelo] || calc.perfectReceive).toFixed(2)}. Entre 83% y 100% de bateria no se aplica descuento por bateria.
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
                onChange={(e) => setQuotationAnswers((prev) => ({ ...prev, faceIdFunciona: e.target.value === 'nd' ? undefined : e.target.value === 'si' }))}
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
              <p className='text-xl font-bold text-foreground'>${calc.perfectReceive.toFixed(2)}</p>
            </div>
            <div>
              <p className='text-xs text-amber-700 uppercase'>Descuentos</p>
              <p className='text-xl font-bold text-amber-700'>-${calc.totalDeduction.toFixed(2)}</p>
            </div>
            <div>
              <p className='text-xs text-emerald-700 uppercase'>Precio a recibir</p>
              <p className='text-xl font-bold text-emerald-700'>${calc.receivePrice.toFixed(2)}</p>
            </div>
          </div>

          {calc.breakdown.length > 0 && (
            <div className='rounded-xl border border-border/60 bg-secondary/20 p-3'>
              <p className='text-xs font-semibold text-foreground mb-2'>Desglose de deducciones</p>
              <div className='space-y-1'>
                {calc.breakdown.map((item, idx) => (
                  <p key={`${item.question_key}-${idx}`} className='text-xs text-muted-foreground'>
                    {item.notes || item.question_key}: -${item.deduction_amount.toFixed(2)}
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className='flex flex-wrap items-center justify-end gap-2'>
            <Button type='button' variant='outline' className='rounded-xl' onClick={handlePrintCurrent} disabled={!requiredReady}>
              <Printer className='h-4 w-4 mr-2' />
              Imprimir cotizacion
            </Button>
            <Button type='button' className='rounded-xl' onClick={handleSave} disabled={loadingSave || !requiredReady}>
              {loadingSave && <Loader2 className='h-4 w-4 mr-2 animate-spin' />}
              Guardar cotizacion
            </Button>
          </div>
        </section>

        <section className='liquid-chart rounded-2xl overflow-hidden'>
          <div className='p-5 border-b border-border/60 flex items-center gap-2'>
            <FileText className='h-4 w-4 text-primary' />
            <h2 className='text-sm font-bold text-foreground uppercase tracking-wide'>Ultimas cotizaciones</h2>
          </div>
          <div className='overflow-x-auto'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Vendedor</TableHead>
                  <TableHead>Equipo</TableHead>
                  <TableHead>Recibe ($)</TableHead>
                  <TableHead>Accion</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(recent ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className='h-20 text-center text-muted-foreground'>
                      Sin cotizaciones registradas
                    </TableCell>
                  </TableRow>
                ) : (
                  (recent ?? []).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className='text-xs'>{row.fecha}</TableCell>
                      <TableCell className='text-xs'>{row.cliente_nombre}</TableCell>
                      <TableCell className='text-xs'>{row.vendedor_nombre}</TableCell>
                      <TableCell className='text-xs'>{row.modelo} {row.gb === 1024 ? '1TB' : `${row.gb}GB`}</TableCell>
                      <TableCell className='font-semibold text-emerald-700'>${Number(row.precio_recepcion).toFixed(2)}</TableCell>
                      <TableCell>
                        <Button size='sm' variant='outline' className='rounded-xl' onClick={() => printRow(row)}>
                          <Printer className='h-3.5 w-3.5 mr-1' />
                          Imprimir
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </section>
      </main>
    </div>
  )
}
