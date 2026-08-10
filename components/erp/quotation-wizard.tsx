'use client'

import { useEffect, useMemo, useState, useSyncExternalStore, type PointerEvent } from 'react'
import Image from 'next/image'
import { createPortal } from 'react-dom'
import type { LucideIcon } from 'lucide-react'
import {
  BatteryMedium,
  Box,
  ClipboardList,
  PackageCheck,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Wrench,
  Menu,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { quotationModels } from '@/lib/quotation-utils'
import { quotationDefaultSalePrice } from '@/lib/quotation-utils'
import type { QuotationFaults } from '@/lib/quotation-utils'
import type { QuotationAnswers } from '@/lib/quotation-engine'
import type { QuotationEngineResultDto } from '@/lib/api/contracts'
import { quotationApi } from '@/lib/api/quotation-client'
import { inferFaultsFromDetails } from '@/lib/social-quotation'
import { resolveWizardAsset } from '@/lib/quotation-wizard/assets'

interface QuotationWizardProps {
  onApply: (input: {
    modelo: string
    gb: string
    bateria: string
    faults: QuotationFaults
    answers: QuotationAnswers
    observaciones: string
  }) => void
  imageAssets?: Record<string, string>
  mobileFullscreen?: boolean
  onExit?: () => void
}

type StepDirection = 'next' | 'prev'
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

type CameraLayout = 'single' | 'dual' | 'triple'
type CameraModule = 'square' | 'vertical' | 'diagonal'

interface SketchProfile {
  layout: CameraLayout
  module: CameraModule
  title: string
}

interface StepCue {
  label: string
}

interface StepApiState {
  loading: boolean
  error: string | null
}

interface WizardChoiceCardProps {
  title: string
  description: string
  active?: boolean
  tone?: 'default' | 'danger'
  onClick: () => void
}

const gbOptions = [64, 128, 256, 512, 1024]

function WizardChoiceCard({ title, description, active = false, tone = 'default', onClick }: WizardChoiceCardProps) {
  const activeClass = tone === 'danger'
    ? 'border-rose-500 bg-rose-50 text-rose-950 shadow-lg shadow-rose-100'
    : 'border-primary bg-primary/10 text-foreground shadow-lg shadow-blue-100'

  return (
    <button
      type='button'
      onClick={onClick}
      className={cn(
        'w-full rounded-2xl border p-4 text-left transition-all duration-200',
        active
          ? activeClass
          : 'border-border/60 bg-white/85 text-muted-foreground hover:border-primary/40 hover:bg-primary/5'
      )}
    >
      <p className='text-sm font-semibold'>{title}</p>
      <p className='mt-1 text-xs leading-5'>{description}</p>
    </button>
  )
}

function getSketchProfile(model: string): SketchProfile {
  const normalized = model.toLowerCase()
  if (!normalized) {
    return { layout: 'dual', module: 'diagonal', title: 'Arquitectura trasera de referencia' }
  }

  if (normalized.includes('pro max') || normalized.includes(' pro')) {
    return { layout: 'triple', module: 'square', title: 'Módulo trasero Pro' }
  }

  if (normalized.includes('se') || normalized.includes('xr')) {
    return { layout: 'single', module: 'square', title: 'Módulo trasero básico' }
  }

  if (normalized.includes('11')) {
    return { layout: 'dual', module: 'square', title: 'Módulo doble clásico' }
  }

  if (normalized.includes('iphone 16') && !normalized.includes('pro')) {
    return { layout: 'dual', module: 'vertical', title: 'Módulo doble vertical (serie 16)' }
  }

  if (normalized.includes('13') || normalized.includes('14') || normalized.includes('15') || normalized.includes('16') || normalized.includes('17')) {
    return { layout: 'dual', module: 'diagonal', title: 'Módulo doble diagonal' }
  }

  return { layout: 'dual', module: 'vertical', title: 'Módulo doble vertical' }
}

function PhoneBackSketch({ model, className }: { model: string; className?: string }) {
  const profile = getSketchProfile(model)

  return (
    <div className={cn('w-20 rounded-xl border border-white/40 bg-white/20 p-1.5 shadow-md backdrop-blur-sm', className)}>
      <div className='relative h-16 rounded-lg border border-white/35 bg-black/20'>
        <div className='absolute inset-x-0 top-1 text-center'>
          <p className='text-[9px] font-semibold uppercase tracking-wide text-white/90'>
            {model ? model.replace('iPhone ', 'IP ') : 'IP'}
          </p>
        </div>

        <div className='absolute left-2 top-4 rounded-lg border border-white/35 bg-black/25 p-1.5'>
          {profile.layout === 'single' && (
            <div className='h-4.5 w-4.5 rounded-full border border-white/50 bg-black/40' />
          )}

          {profile.layout === 'dual' && profile.module === 'vertical' && (
            <div className='space-y-1.5'>
              <div className='h-4.5 w-4.5 rounded-full border border-white/50 bg-black/40' />
              <div className='h-4.5 w-4.5 rounded-full border border-white/50 bg-black/40' />
            </div>
          )}

          {profile.layout === 'dual' && profile.module === 'diagonal' && (
            <div className='relative h-8 w-8'>
              <div className='absolute left-0 top-0 h-4.5 w-4.5 rounded-full border border-white/50 bg-black/40' />
              <div className='absolute bottom-0 right-0 h-4.5 w-4.5 rounded-full border border-white/50 bg-black/40' />
            </div>
          )}

          {profile.layout === 'dual' && profile.module === 'square' && (
            <div className='grid grid-cols-2 gap-1.5'>
              <div className='h-4 w-4 rounded-full border border-white/50 bg-black/40' />
              <div className='h-4 w-4 rounded-full border border-white/50 bg-black/40' />
            </div>
          )}

          {profile.layout === 'triple' && (
            <div className='grid grid-cols-2 gap-1.5'>
              <div className='h-4 w-4 rounded-full border border-white/50 bg-black/40' />
              <div className='h-4 w-4 rounded-full border border-white/50 bg-black/40' />
              <div className='h-4 w-4 rounded-full border border-white/50 bg-black/40' />
              <div className='h-2 w-2 self-center justify-self-center rounded-full border border-white/50 bg-white/30' />
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

function getStepCue(step: StepKey): StepCue {
  switch (step) {
    case 'capacidad':
      return { label: 'Memoria' }
    case 'bateria':
      return { label: 'Batería' }
    case 'face_id':
      return { label: 'Face ID' }
    case 'pantalla':
      return { label: 'Pantalla' }
    case 'historial_piezas':
      return { label: 'Piezas' }
    case 'pantalla_cambiada':
      return { label: 'Reemplazo' }
    case 'detalles_fisicos':
      return { label: 'Detalles' }
    case 'caja_original':
      return { label: 'Caja' }
    default:
      return { label: 'Modelo' }
  }
}

function renderStepMicroVisual(step: StepKey, gb: string, bateria: string) {
  if (step === 'capacidad') {
    return (
      <div className='mt-1 flex items-end gap-1'>
        <div className='h-2 w-1 rounded bg-white/80' />
        <div className='h-3 w-1 rounded bg-white/80' />
        <div className='h-4 w-1 rounded bg-white/80' />
        <span className='ml-1 text-[9px] text-white/85'>{gb}GB</span>
      </div>
    )
  }

  if (step === 'bateria') {
    return (
      <div className='mt-1 flex items-center gap-1'>
        <div className='relative h-3 w-7 rounded-[3px] border border-white/80'>
          <div
            className='h-full rounded-[2px] bg-emerald-300'
            style={{ width: `${Math.max(5, Math.min(100, Number(bateria) || 0))}%` }}
          />
        </div>
        <span className='text-[9px] text-white/85'>{bateria}%</span>
      </div>
    )
  }

  if (step === 'face_id') {
    return <p className='mt-1 text-[9px] text-white/85'>Verificación facial</p>
  }

  if (step === 'pantalla') {
    return <p className='mt-1 text-[9px] text-white/85'>Display y touch</p>
  }

  if (step === 'historial_piezas') {
    return <p className='mt-1 text-[9px] text-white/85'>Historial técnico</p>
  }

  if (step === 'pantalla_cambiada') {
    return <p className='mt-1 text-[9px] text-white/85'>Módulo reemplazado</p>
  }

  if (step === 'detalles_fisicos') {
    return <p className='mt-1 text-[9px] text-white/85'>Estado físico</p>
  }

  if (step === 'caja_original') {
    return <p className='mt-1 text-[9px] text-white/85'>Accesorios y caja</p>
  }

  return <p className='mt-1 text-[9px] text-white/85'>Arquitectura del modelo</p>
}

function getStepValueSummary(step: StepKey, data: {
  modelo: string
  gb: string
  bateria: string
  faceIdFunciona: boolean | null
  pantallaFunciona: boolean | null
  historialPiezaCambiada: boolean | null
  pantallaCambiada: boolean | null
  detallesFisicos: string
  cajaOriginal: boolean | null
}) {
  switch (step) {
    case 'modelo':
      return data.modelo || 'Pendiente'
    case 'capacidad':
      return data.gb ? `${data.gb} GB` : 'Pendiente'
    case 'bateria':
      return data.bateria ? `${data.bateria}%` : 'Pendiente'
    case 'face_id':
      return data.faceIdFunciona == null ? 'Pendiente' : data.faceIdFunciona ? 'Funciona' : 'Con falla'
    case 'pantalla':
      return data.pantallaFunciona == null ? 'Pendiente' : data.pantallaFunciona ? 'Buena' : 'Con falla'
    case 'historial_piezas':
      return data.historialPiezaCambiada == null ? 'Pendiente' : data.historialPiezaCambiada ? 'Sí tiene historial' : 'Sin historial'
    case 'pantalla_cambiada':
      return data.pantallaCambiada == null ? 'Pendiente' : data.pantallaCambiada ? 'Sí fue cambiada' : 'Original'
    case 'detalles_fisicos':
      return data.detallesFisicos.trim() ? 'Registrados' : 'Sin detalles'
    case 'caja_original':
      return data.cajaOriginal == null ? 'Pendiente' : data.cajaOriginal ? 'Sí posee' : 'No posee'
    default:
      return 'Pendiente'
  }
}

const stepOrder: StepKey[] = [
  'modelo',
  'capacidad',
  'bateria',
  'face_id',
  'pantalla',
  'historial_piezas',
  'pantalla_cambiada',
  'detalles_fisicos',
  'caja_original',
]

const defaultStepKey: StepKey = 'modelo'

const stepMeta: Record<
  StepKey,
  {
    title: string
    subtitle: string
    icon: LucideIcon
    theme: string
    imageTheme: string
  }
> = {
  modelo: {
    title: 'Selecciona el modelo',
    subtitle: 'Base técnica para la cotización del equipo',
    icon: Smartphone,
    theme: 'from-emerald-200/50 via-cyan-100/40 to-transparent',
    imageTheme: 'from-emerald-300/25 via-cyan-300/15 to-transparent',
  },
  capacidad: {
    title: 'Capacidad de memoria',
    subtitle: 'Mayor capacidad puede elevar el valor de recepción',
    icon: Box,
    theme: 'from-cyan-200/50 via-blue-100/40 to-transparent',
    imageTheme: 'from-cyan-300/25 via-blue-300/15 to-transparent',
  },
  bateria: {
    title: 'Estado de batería',
    subtitle: '83% a 100% se considera rango saludable',
    icon: BatteryMedium,
    theme: 'from-lime-200/50 via-emerald-100/40 to-transparent',
    imageTheme: 'from-lime-300/25 via-emerald-300/15 to-transparent',
  },
  face_id: {
    title: 'Prueba de Face ID',
    subtitle: 'Validación biométrica del dispositivo',
    icon: ScanFace,
    theme: 'from-indigo-200/50 via-sky-100/40 to-transparent',
    imageTheme: 'from-indigo-300/25 via-sky-300/15 to-transparent',
  },
  pantalla: {
    title: 'Revisión de pantalla',
    subtitle: 'Display, touch y calidad visual',
    icon: ShieldCheck,
    theme: 'from-violet-200/50 via-fuchsia-100/40 to-transparent',
    imageTheme: 'from-violet-300/25 via-fuchsia-300/15 to-transparent',
  },
  historial_piezas: {
    title: 'Historial de piezas',
    subtitle: 'Repuestos previos impactan el valor final',
    icon: ClipboardList,
    theme: 'from-amber-200/50 via-orange-100/40 to-transparent',
    imageTheme: 'from-amber-300/25 via-orange-300/15 to-transparent',
  },
  pantalla_cambiada: {
    title: 'Pantalla reemplazada',
    subtitle: 'Confirma si hubo cambio de módulo de pantalla',
    icon: Wrench,
    theme: 'from-orange-200/50 via-rose-100/40 to-transparent',
    imageTheme: 'from-orange-300/25 via-rose-300/15 to-transparent',
  },
  detalles_fisicos: {
    title: 'Detalles físicos',
    subtitle: 'Golpes, rayones o daños visibles',
    icon: ClipboardList,
    theme: 'from-rose-200/50 via-red-100/40 to-transparent',
    imageTheme: 'from-rose-300/25 via-red-300/15 to-transparent',
  },
  caja_original: {
    title: 'Caja original',
    subtitle: 'Dato adicional para cerrar la cotización',
    icon: PackageCheck,
    theme: 'from-teal-200/50 via-emerald-100/40 to-transparent',
    imageTheme: 'from-teal-300/25 via-emerald-300/15 to-transparent',
  },
}

const initialEngineResult: QuotationEngineResultDto = {
  perfectReceive: 0,
  totalDeduction: 0,
  receivePrice: 0,
  score: 0,
  breakdown: [],
}

function emptyStepApiState(): Record<StepKey, StepApiState> {
  return {
    modelo: { loading: false, error: null },
    capacidad: { loading: false, error: null },
    bateria: { loading: false, error: null },
    face_id: { loading: false, error: null },
    pantalla: { loading: false, error: null },
    historial_piezas: { loading: false, error: null },
    pantalla_cambiada: { loading: false, error: null },
    detalles_fisicos: { loading: false, error: null },
    caja_original: { loading: false, error: null },
  }
}

export function QuotationWizard({
  onApply,
  imageAssets,
  mobileFullscreen = false,
  onExit,
}: QuotationWizardProps) {
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState<StepDirection>('next')
  const [modelo, setModelo] = useState('')
  const [modelQuery, setModelQuery] = useState('')
  const [gb, setGb] = useState('128')
  const [bateria, setBateria] = useState('100')
  const [faceIdFunciona, setFaceIdFunciona] = useState<boolean | null>(null)
  const [pantallaFunciona, setPantallaFunciona] = useState<boolean | null>(null)
  const [historialPiezaCambiada, setHistorialPiezaCambiada] = useState<boolean | null>(null)
  const [pantallaCambiada, setPantallaCambiada] = useState<boolean | null>(null)
  const [detallesFisicos, setDetallesFisicos] = useState('')
  const [cajaOriginal, setCajaOriginal] = useState<boolean | null>(null)
  const [imageLoadFailures, setImageLoadFailures] = useState<Record<string, true>>({})
  const [dragStartX, setDragStartX] = useState<number | null>(null)
  const [dragX, setDragX] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [apiResult, setApiResult] = useState<QuotationEngineResultDto>(initialEngineResult)
  const [stepApiState, setStepApiState] = useState<Record<StepKey, StepApiState>>(emptyStepApiState)
  const isClient = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false
  )

  const stepKey = stepOrder[step] ?? defaultStepKey
  const progress = ((step + 1) / stepOrder.length) * 100
  const meta = stepMeta[stepKey]
  const Icon = meta.icon
  const cue = getStepCue(stepKey)
  const completedSteps = stepOrder.filter((item, index) => {
    if (index >= step) return false
    return getStepValueSummary(item, {
      modelo,
      gb,
      bateria,
      faceIdFunciona,
      pantallaFunciona,
      historialPiezaCambiada,
      pantallaCambiada,
      detallesFisicos,
      cajaOriginal,
    }) !== 'Pendiente'
  }).length

  const filteredModels = useMemo(() => {
    const q = modelQuery.trim().toLowerCase()
    if (!q) return quotationModels
    return quotationModels.filter((m) => m.toLowerCase().includes(q))
  }, [modelQuery])

  const resolvedImageAsset = useMemo(() => {
    return resolveWizardAsset({
      model: modelo,
      step: stepKey,
      ...(imageAssets ? { imageAssets } : {}),
      failedPaths: imageLoadFailures,
    })
  }, [imageAssets, imageLoadFailures, modelo, stepKey])

  const imageSourceBadge = useMemo(() => {
    if (resolvedImageAsset.sourceType === 'model-specific') {
      return {
        label: 'Asset del modelo',
        tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      }
    }

    if (resolvedImageAsset.sourceType === 'configured-generic') {
      return {
        label: 'Asset genérico configurado',
        tone: 'bg-sky-50 text-sky-700 border-sky-200',
      }
    }

    if (resolvedImageAsset.sourceType === 'runtime-fallback') {
      return {
        label: 'Fallback runtime activo',
        tone: 'bg-amber-50 text-amber-800 border-amber-200',
      }
    }

    return {
      label: 'Ruta derivada por modelo',
      tone: 'bg-slate-50 text-slate-700 border-slate-200',
    }
  }, [resolvedImageAsset.sourceType])

  const liveDraft = useMemo(() => {
    const faults = inferFaultsFromDetails(detallesFisicos, {
      pantalla: pantallaFunciona === false,
      bateria: false,
      faceId: faceIdFunciona === false,
      camara: false,
      tapaTrasera: false,
      botones: false,
      parlantesMic: false,
      puertoCarga: false,
      senal: false,
      danoAgua: false,
      noEnciende: false,
    })

    const answers: QuotationAnswers = {}
    if (faceIdFunciona !== null) answers.faceIdFunciona = faceIdFunciona
    if (historialPiezaCambiada !== null) answers.historialPiezaCambiada = historialPiezaCambiada
    if (pantallaCambiada !== null) answers.pantallaCambiada = pantallaCambiada
    answers.cajaOriginal = cajaOriginal
    const detalles = detallesFisicos.trim()
    if (detalles) answers.detallesFisicos = detalles

    const salePrice = quotationDefaultSalePrice[modelo] || 0

    return {
      faults,
      answers,
      salePrice,
    }
  }, [cajaOriginal, detallesFisicos, faceIdFunciona, historialPiezaCambiada, modelo, pantallaCambiada, pantallaFunciona])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const media = window.matchMedia('(max-width: 767px)')
    const apply = () => setIsMobile(media.matches)
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])

  const canGoNext = (() => {
    if (stepKey === 'modelo') return Boolean(modelo)
    if (stepKey === 'capacidad') return Boolean(gb)
    if (stepKey === 'bateria') return Number(bateria) >= 0 && Number(bateria) <= 100
    if (stepKey === 'face_id') return faceIdFunciona !== null
    if (stepKey === 'pantalla') return pantallaFunciona !== null
    if (stepKey === 'historial_piezas') return historialPiezaCambiada !== null
    if (stepKey === 'pantalla_cambiada') return pantallaCambiada !== null
    if (stepKey === 'detalles_fisicos') return true
    if (stepKey === 'caja_original') return cajaOriginal !== null
    return false
  })()

  const canGoPrev = step > 0
  const insightPills = [
    modelo ? modelo : 'Modelo pendiente',
    `${gb} GB`,
    `${bateria}% batería`,
    liveDraft.faults.pantalla ? 'Pantalla con falla' : 'Pantalla ok',
    cajaOriginal == null ? 'Caja por confirmar' : cajaOriginal ? 'Con caja original' : 'Sin caja',
  ]

  const goPrev = () => {
    setDirection('prev')
    setStep((current) => Math.max(0, current - 1))
  }

  const runStepCalculation = async (targetStep: StepKey, stepIndex: number) => {
    if (!modelo) {
      setStepApiState((prev) => ({
        ...prev,
        [targetStep]: { loading: false, error: 'Selecciona un modelo antes de calcular.' },
      }))
      return false
    }

    const salePrice = quotationDefaultSalePrice[modelo] || 0
    if (salePrice <= 0) {
      setStepApiState((prev) => ({
        ...prev,
        [targetStep]: { loading: false, error: 'No hay precio de referencia para este modelo.' },
      }))
      return false
    }

    setStepApiState((prev) => ({
      ...prev,
      [targetStep]: { loading: true, error: null },
    }))

    try {
      const response = await quotationApi.calculate({
        model: modelo,
        salePrice,
        batteryPercent: Number.parseInt(bateria || '0', 10) || 0,
        faults: liveDraft.faults,
        answers: liveDraft.answers,
        wizard: {
          gb,
          observaciones: detallesFisicos.trim(),
          step: targetStep,
          stepIndex,
          completedSteps,
          totalSteps: stepOrder.length,
        },
      })
      setApiResult(response.result)
      setStepApiState((prev) => ({
        ...prev,
        [targetStep]: { loading: false, error: null },
      }))
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo calcular la cotización en este paso.'
      setStepApiState((prev) => ({
        ...prev,
        [targetStep]: { loading: false, error: message },
      }))
      return false
    }
  }

  const goNext = async () => {
    if (!canGoNext || stepApiState[stepKey].loading) return
    const ok = await runStepCalculation(stepKey, step)
    if (!ok) return
    setDirection('next')
    setStep((current) => Math.min(stepOrder.length - 1, current + 1))
  }

  const resetDrag = () => {
    setDragStartX(null)
    setDragX(0)
    setIsDragging(false)
  }

  const onCardPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    setDragStartX(event.clientX)
    setIsDragging(true)
  }

  const onCardPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartX === null) return
    setDragX(event.clientX - dragStartX)
  }

  const onCardPointerUp = () => {
    if (dragStartX === null) return
    const threshold = 70
    if (dragX <= -threshold && step < stepOrder.length - 1 && canGoNext) {
      void goNext()
      resetDrag()
      return
    }
    if (dragX >= threshold && canGoPrev) {
      goPrev()
      resetDrag()
      return
    }
    resetDrag()
  }

  const handleFinish = async () => {
    if (stepApiState[stepKey].loading) return
    const ok = await runStepCalculation(stepKey, step)
    if (!ok) return

    onApply({
      modelo,
      gb,
      bateria,
      faults: liveDraft.faults,
      answers: liveDraft.answers,
      observaciones: detallesFisicos.trim(),
    })
  }

  const content = (
    <div className={mobileFullscreen ? 'fixed inset-0 z-[200] bg-background md:static md:inset-auto md:z-auto' : ''}>
      <div
        className={cn(
          'relative space-y-4 overflow-x-hidden rounded-[2rem] border border-border/60 bg-card p-4 shadow-soft',
          mobileFullscreen
            ? 'h-[100dvh] overflow-y-auto rounded-none border-0 p-3 md:h-auto md:rounded-2xl md:border md:p-4'
            : ''
        )}
      >
        <div className={cn('pointer-events-none absolute inset-0 bg-gradient-to-br opacity-70 transition-all duration-500', meta.theme)} />

        <div
          className={cn(
            'relative z-10 space-y-2',
            mobileFullscreen
              ? 'sticky top-0 z-20 -mx-3 border-b border-border/60 bg-background/95 px-3 pb-2 pt-1 backdrop-blur-sm md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:pb-0 md:pt-0 md:backdrop-blur-0'
              : ''
          )}
        >
          {!mobileFullscreen && (
            <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
              <div className='space-y-1'>
                <div className='flex items-center gap-2'>
                  <span className='rounded-full bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary'>Wizard dinámico</span>
                  <span className='rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700'>Paso {step + 1}/{stepOrder.length}</span>
                </div>
                <p className='text-lg font-semibold text-foreground'>{meta.title}</p>
                <p className='text-sm text-muted-foreground'>{meta.subtitle}</p>
              </div>
              {onExit && (
                <Button type='button' variant='outline' className='rounded-xl' onClick={onExit}>
                  Cerrar
                </Button>
              )}
            </div>
          )}
          {mobileFullscreen && (
            <div className='flex items-center justify-between gap-2'>
              <p className='text-xs font-semibold uppercase tracking-wide text-primary'>Paso {step + 1} de {stepOrder.length}</p>
              <div className='flex items-center gap-2'>
                <span className='text-[11px] text-muted-foreground'>{meta.title}</span>
                {onExit && (
                  <Button type='button' variant='outline' size='sm' className='h-7 rounded-lg px-2' onClick={onExit}>
                    <Menu className='mr-1 h-3.5 w-3.5' />
                    Menu
                  </Button>
                )}
              </div>
            </div>
          )}
          <div className='h-2 w-full rounded-full bg-secondary'>
            <div className='h-2 rounded-full bg-primary transition-all duration-300' style={{ width: `${progress}%` }} />
          </div>
          {!mobileFullscreen && <p className='text-xs text-muted-foreground'>{completedSteps} pasos confirmados · {stepOrder.length - completedSteps} por revisar</p>}
        </div>

        <div className='relative z-10 grid gap-4 xl:grid-cols-[1.15fr_0.85fr]'>
          <div
            key={`content-${stepKey}`}
            className={cn(
              'order-2 space-y-3 animate-in duration-300 md:order-1',
              direction === 'next' ? 'fade-in slide-in-from-right-6' : 'fade-in slide-in-from-left-6'
            )}
          >
            <div className='rounded-[2rem] border border-primary/10 bg-white/90 p-3 shadow-soft backdrop-blur-sm'>
              <div className='mb-3 rounded-[1.5rem] bg-gradient-to-r from-primary/10 via-violet-50 to-emerald-50 p-4'>
                <div className='flex items-start gap-3'>
                  <div className='rounded-2xl bg-white p-3 shadow-sm'>
                    <Icon className='h-5 w-5 text-primary' />
                  </div>
                  <div>
                    <p className='text-xs font-semibold uppercase tracking-[0.22em] text-primary/80'>{cue.label}</p>
                    <h3 className='mt-1 text-xl font-semibold text-foreground'>{meta.title}</h3>
                    <p className='mt-1 text-sm text-muted-foreground'>{meta.subtitle}</p>
                  </div>
                </div>
              </div>
              {stepKey === 'modelo' && (
                <div className='space-y-3 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Cuál es el modelo del equipo?</Label>
                  {isMobile && (
                    <select
                      value={modelo}
                      onChange={(e) => setModelo(e.target.value)}
                      className='h-10 w-full rounded-xl border border-border bg-background px-3 text-sm'
                    >
                      <option value=''>Selecciona modelo</option>
                      {quotationModels.map((m) => (
                        <option key={`native-${m}`} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  )}
                  {!isMobile && (
                    <>
                      <Input
                        value={modelQuery}
                        onChange={(e) => setModelQuery(e.target.value)}
                        placeholder='Buscar modelo...'
                        className='rounded-xl bg-background'
                      />
                      <div className='max-h-56 space-y-2 overflow-y-auto rounded-xl border border-border/60 bg-background p-2'>
                        {filteredModels.length === 0 && (
                          <p className='px-2 py-3 text-xs text-muted-foreground'>No hay modelos con ese filtro</p>
                        )}
                        {filteredModels.map((m) => (
                          <button
                            key={m}
                            type='button'
                            onClick={() => setModelo(m)}
                            className={cn(
                              'w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                              modelo === m
                                ? 'border-primary bg-primary/10 text-foreground'
                                : 'border-border/60 bg-card hover:bg-secondary'
                            )}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {stepKey === 'capacidad' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>Capacidad de memoria</Label>
                  <div className='grid grid-cols-2 gap-2 sm:grid-cols-3'>
                    {gbOptions.map((value) => {
                      const option = String(value)
                      return (
                        <WizardChoiceCard
                          key={option}
                          title={value === 1024 ? '1 TB' : `${value} GB`}
                          description='Ajusta el valor base según capacidad instalada.'
                          active={gb === option}
                          onClick={() => setGb(option)}
                        />
                      )
                    })}
                  </div>
                </div>
              )}

              {stepKey === 'bateria' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Cuál es el porcentaje de batería?</Label>
                  <Input
                    type='number'
                    min={0}
                    max={100}
                    value={bateria}
                    onChange={(e) => setBateria(e.target.value)}
                    className='rounded-xl bg-background'
                  />
                </div>
              )}

              {stepKey === 'face_id' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Face ID funciona correctamente?</Label>
                  <div className='grid grid-cols-2 gap-2'>
                    <WizardChoiceCard title='Sí funciona' description='Mantiene valor biométrico del equipo.' active={faceIdFunciona === true} onClick={() => setFaceIdFunciona(true)} />
                    <WizardChoiceCard title='No funciona' description='Aplica descuento por falla de Face ID.' active={faceIdFunciona === false} tone='danger' onClick={() => setFaceIdFunciona(false)} />
                  </div>
                </div>
              )}

              {stepKey === 'pantalla' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Pantalla funciona y está en buen estado?</Label>
                  <div className='grid grid-cols-2 gap-2'>
                    <WizardChoiceCard title='Sí, está bien' description='Sin deducción directa por display/touch.' active={pantallaFunciona === true} onClick={() => setPantallaFunciona(true)} />
                    <WizardChoiceCard title='No, tiene falla' description='Descuenta por pantalla rota o con problemas.' active={pantallaFunciona === false} tone='danger' onClick={() => setPantallaFunciona(false)} />
                  </div>
                </div>
              )}

              {stepKey === 'historial_piezas' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Tiene historial de pieza cambiada?</Label>
                  <div className='grid grid-cols-2 gap-2'>
                    <WizardChoiceCard title='Sí tiene historial' description='Puede requerir revisión adicional del equipo.' active={historialPiezaCambiada === true} tone='danger' onClick={() => setHistorialPiezaCambiada(true)} />
                    <WizardChoiceCard title='No tiene historial' description='Equipo sin piezas reportadas como cambiadas.' active={historialPiezaCambiada === false} onClick={() => setHistorialPiezaCambiada(false)} />
                  </div>
                </div>
              )}

              {stepKey === 'pantalla_cambiada' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Tiene pantalla cambiada?</Label>
                  <div className='grid grid-cols-2 gap-2'>
                    <WizardChoiceCard title='Sí fue cambiada' description='Puede afectar valor y percepción del equipo.' active={pantallaCambiada === true} tone='danger' onClick={() => setPantallaCambiada(true)} />
                    <WizardChoiceCard title='No ha sido cambiada' description='Se mantiene como pantalla original reportada.' active={pantallaCambiada === false} onClick={() => setPantallaCambiada(false)} />
                  </div>
                </div>
              )}

              {stepKey === 'detalles_fisicos' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>Detalles físicos (golpes, rayones, pantalla rota, etc.)</Label>
                  <Textarea
                    value={detallesFisicos}
                    onChange={(e) => setDetallesFisicos(e.target.value)}
                    className='rounded-xl bg-background'
                    rows={4}
                    placeholder='Ej: tiene la pantalla rota en la parte superior'
                  />
                </div>
              )}

              {stepKey === 'caja_original' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Posee caja original?</Label>
                  <div className='grid grid-cols-2 gap-2'>
                    <WizardChoiceCard title='Sí posee caja' description='Puede mejorar la percepción y precio final.' active={cajaOriginal === true} onClick={() => setCajaOriginal(true)} />
                    <WizardChoiceCard title='No posee caja' description='Se registra para el ajuste final.' active={cajaOriginal === false} tone='danger' onClick={() => setCajaOriginal(false)} />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className={cn('order-1 rounded-[2rem] border border-border/60 bg-gradient-to-b p-3 md:order-2 md:p-4 xl:sticky xl:top-4 xl:self-start', meta.imageTheme)}>
            <div className='mb-3 rounded-[1.5rem] border border-white/60 bg-white/70 p-4 shadow-sm backdrop-blur-md'>
              <div className='flex items-center justify-between gap-3'>
                <div>
                  <p className='text-[11px] font-semibold uppercase tracking-[0.18em] text-primary'>Resumen en vivo</p>
                  <p className='mt-1 text-lg font-semibold text-foreground'>${apiResult.receivePrice.toFixed(2)}</p>
                </div>
                <div className='rounded-2xl bg-emerald-50 px-3 py-2 text-right'>
                  <p className='text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>Score</p>
                  <p className='text-base font-bold text-emerald-800'>{apiResult.score}/10</p>
                </div>
              </div>
              <div className='mt-3 flex flex-wrap gap-2'>
                {insightPills.map((item) => (
                  <span key={item} className='rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700'>{item}</span>
                ))}
              </div>
              <div className='mt-4 space-y-2'>
                {stepOrder.map((item, index) => {
                  const isCurrent = item === stepKey
                  const label = getStepValueSummary(item, {
                    modelo,
                    gb,
                    bateria,
                    faceIdFunciona,
                    pantallaFunciona,
                    historialPiezaCambiada,
                    pantallaCambiada,
                    detallesFisicos,
                    cajaOriginal,
                  })
                  return (
                    <div key={item} className={cn('flex items-center justify-between rounded-2xl px-3 py-2 text-xs', isCurrent ? 'bg-primary/10 text-primary' : 'bg-white/80 text-slate-600')}>
                      <span className='font-semibold'>{index + 1}. {stepMeta[item].title}</span>
                      <span className='max-w-[48%] truncate text-right'>{label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
            <p className='mb-1 text-[11px] text-muted-foreground md:hidden'>Desliza para cambiar</p>
            <div
              className={cn(
                'relative h-[clamp(12rem,34vh,17rem)] w-full overflow-hidden rounded-lg bg-background md:h-[clamp(16rem,44vh,22rem)]',
                !isDragging && 'transition-transform duration-200 ease-out'
              )}
              style={{
                transform: `translateX(${dragX}px) rotate(${dragX * 0.02}deg)`,
                touchAction: 'pan-y',
              }}
              onPointerDown={onCardPointerDown}
              onPointerMove={onCardPointerMove}
              onPointerUp={onCardPointerUp}
              onPointerCancel={resetDrag}
              onPointerLeave={() => {
                if (isDragging) onCardPointerUp()
              }}
            >
              <div className='pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.45),transparent_55%)]' />
              <Image
                key={`${stepKey}-${resolvedImageAsset.resolvedPath}-${imageLoadFailures[resolvedImageAsset.resolvedPath] ? 'fallback' : 'source'}`}
                src={resolvedImageAsset.imageSrc}
                alt={`Ilustración ${stepKey}`}
                fill
                className='animate-in fade-in zoom-in-95 duration-500 object-cover'
                sizes='(max-width: 768px) 100vw, 40vw'
                priority
                onError={() => {
                  setImageLoadFailures((prev) => {
                    if (prev[resolvedImageAsset.resolvedPath]) return prev
                    return {
                      ...prev,
                      [resolvedImageAsset.resolvedPath]: true,
                    }
                  })
                }}
              />
            </div>
            <div className='mt-2 flex flex-wrap items-center gap-2'>
              <span className={cn('rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide', imageSourceBadge.tone)}>
                {imageSourceBadge.label}
              </span>
              <span className='text-[10px] text-muted-foreground break-all'>
                {resolvedImageAsset.imageSrc}
              </span>
            </div>
            <div className='mt-3 rounded-[1.5rem] border border-white/45 bg-black/20 p-3 shadow-sm backdrop-blur-md'>
              <div className='flex items-start justify-between gap-2'>
                <div className='min-w-0'>
                  <div className='flex items-center gap-1.5'>
                    <Icon className='h-3.5 w-3.5 text-white' />
                    <span className='text-[10px] font-semibold uppercase tracking-wide text-white'>{cue.label}</span>
                  </div>
                  {renderStepMicroVisual(stepKey, gb, bateria)}
                </div>
                <PhoneBackSketch model={modelo} className='hidden w-24 shrink-0 bg-white/15 sm:block' />
              </div>
              <p className='mt-1 text-[11px] text-white/80'>Referencia: {modelo || 'equipo'}.</p>
            </div>
            <div className='mt-3 rounded-[1.5rem] border border-emerald-200 bg-emerald-50/95 p-4 shadow-sm'>
              <p className='text-[11px] font-semibold uppercase tracking-wide text-emerald-800'>Cotización en vivo</p>
              {modelo ? (
                <div className='mt-2 space-y-1 text-xs text-emerald-950'>
                  <p><span className='font-semibold'>Venta referencia:</span> ${liveDraft.salePrice.toFixed(2)}</p>
                  <p><span className='font-semibold'>Base 10/10:</span> ${apiResult.perfectReceive.toFixed(2)}</p>
                  <p><span className='font-semibold'>Descuentos:</span> -${apiResult.totalDeduction.toFixed(2)}</p>
                  <p className='text-sm font-bold text-emerald-700'>Recibe aprox.: ${apiResult.receivePrice.toFixed(2)}</p>
                  <p><span className='font-semibold'>Puntaje:</span> {apiResult.score}/10</p>
                  {apiResult.breakdown.length > 0 && (
                    <div className='rounded-lg border border-emerald-200 bg-white/80 p-2 text-[11px] text-emerald-900'>
                      {apiResult.breakdown.map((item, index) => (
                        <p key={`${item.question_key}-${index}`}>{item.notes || item.question_key}: -${item.deduction_amount.toFixed(2)}</p>
                      ))}
                    </div>
                  )}
                  <p className='text-[11px] text-emerald-700'>Vista previa basada en precio referencial del modelo. Al aplicar, se recalcula con el precio real disponible.</p>
                </div>
              ) : (
                <p className='mt-2 text-xs text-emerald-900'>Selecciona un modelo para activar la estimación en vivo.</p>
              )}

              {stepApiState[stepKey].loading && (
                <div className='mt-3 rounded-lg border border-sky-200 bg-sky-50 p-2 text-[11px] text-sky-800'>
                  Calculando cotización desde API para este paso...
                </div>
              )}

              {stepApiState[stepKey].error && (
                <div className='mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2 text-[11px] text-rose-800'>
                  <p className='font-semibold'>No se pudo calcular este paso.</p>
                  <p>{stepApiState[stepKey].error}</p>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    className='mt-2 h-7 rounded-lg border-rose-300 bg-white text-rose-700 hover:bg-rose-100'
                    onClick={() => {
                      void runStepCalculation(stepKey, step)
                    }}
                  >
                    Reintentar cálculo API
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div
          className={cn(
            'relative z-10 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between',
            mobileFullscreen
              ? 'sticky bottom-0 -mx-3 border-t border-border/60 bg-background/95 px-3 py-2 backdrop-blur-sm md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-0'
              : ''
          )}
        >
          <Button data-testid='wizard-prev-button' type='button' variant='outline' className='rounded-xl w-full sm:w-auto' disabled={step === 0} onClick={goPrev}>
            Anterior
          </Button>
          {step < stepOrder.length - 1 ? (
            <Button data-testid='wizard-next-button' type='button' className='rounded-xl w-full sm:w-auto' disabled={!canGoNext || stepApiState[stepKey].loading} onClick={() => { void goNext() }}>
              {stepApiState[stepKey].loading ? 'Calculando...' : 'Siguiente'}
            </Button>
          ) : (
            <Button data-testid='wizard-apply-button' type='button' className='rounded-xl w-full sm:w-auto' disabled={!canGoNext || stepApiState[stepKey].loading} onClick={() => { void handleFinish() }}>
              {stepApiState[stepKey].loading ? 'Calculando...' : 'Aplicar al cálculo'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )

  if (mobileFullscreen && isClient) {
    return createPortal(content, document.body)
  }

  return content
}
