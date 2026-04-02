'use client'

import { useEffect, useMemo, useState, type PointerEvent } from 'react'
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
import { calculateQuotationWithRules, type QuotationAnswers } from '@/lib/quotation-engine'
import type { QuotationRule } from '@/lib/types'
import { inferFaultsFromDetails } from '@/lib/social-quotation'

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
  rules?: QuotationRule[]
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

const gbOptions = [64, 128, 256, 512, 1024]

function modelSlug(model: string) {
  return model
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function detectFaultsByDetails(text: string) {
  const normalized = text.toLowerCase()
  return {
    pantalla: /(pantalla rota|pantalla partida|vidrio roto|display roto)/.test(normalized),
    tapaTrasera: /(rayon|rayones|golpe|golpes|abolladura|tapa rota)/.test(normalized),
  }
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

export function QuotationWizard({
  onApply,
  imageAssets,
  rules,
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
  const [imageSrc, setImageSrc] = useState('/quotation-wizard/_generic/modelo.svg')
  const [dragStartX, setDragStartX] = useState<number | null>(null)
  const [dragX, setDragX] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  const stepKey = stepOrder[step]
  const progress = ((step + 1) / stepOrder.length) * 100
  const meta = stepMeta[stepKey]
  const Icon = meta.icon
  const cue = getStepCue(stepKey)

  const filteredModels = useMemo(() => {
    const q = modelQuery.trim().toLowerCase()
    if (!q) return quotationModels
    return quotationModels.filter((m) => m.toLowerCase().includes(q))
  }, [modelQuery])

  const resolvedImagePath = useMemo(() => {
    const slug = modelSlug(modelo || 'generic')
    const specific = imageAssets?.[`${slug}:${stepKey}`]
    if (specific) return specific
    const modelPath = `/quotation-wizard/${slug}/${stepKey}.svg`
    return imageAssets?.[`generic:${stepKey}`] || modelPath
  }, [imageAssets, modelo, stepKey])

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

    const answers: QuotationAnswers = {
      faceIdFunciona: faceIdFunciona ?? undefined,
      historialPiezaCambiada: historialPiezaCambiada ?? undefined,
      pantallaCambiada: pantallaCambiada ?? undefined,
      cajaOriginal,
      detallesFisicos: detallesFisicos.trim() || undefined,
    }

    const salePrice = quotationDefaultSalePrice[modelo] || 0

    return {
      faults,
      answers,
      salePrice,
      result: calculateQuotationWithRules({
        model: modelo,
        salePrice,
        batteryPercent: Number.parseInt(bateria || '0', 10) || 0,
        faults,
        answers,
        rules,
      }),
    }
  }, [bateria, cajaOriginal, detallesFisicos, faceIdFunciona, historialPiezaCambiada, modelo, pantallaCambiada, pantallaFunciona, rules])

  useEffect(() => {
    setImageSrc(resolvedImagePath)
  }, [resolvedImagePath])

  useEffect(() => {
    setMounted(true)
  }, [])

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

  const goPrev = () => {
    setDirection('prev')
    setStep((current) => Math.max(0, current - 1))
  }

  const goNext = () => {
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
      goNext()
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

  const handleFinish = () => {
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
          'relative space-y-3 overflow-x-hidden rounded-2xl border border-border/60 bg-card p-4',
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
            <div className='flex items-center justify-between gap-2'>
              <div className='space-y-0.5'>
                <p className='text-sm font-semibold text-foreground'>{meta.title}</p>
                <p className='text-xs text-muted-foreground'>{meta.subtitle}</p>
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
          {!mobileFullscreen && <p className='text-xs text-muted-foreground'>Paso {step + 1} de {stepOrder.length}</p>}
        </div>

        <div className='relative z-10 grid gap-3 md:grid-cols-[1.1fr_1fr]'>
          <div
            key={`content-${stepKey}`}
            className={cn(
              'order-2 space-y-3 animate-in duration-300 md:order-1',
              direction === 'next' ? 'fade-in slide-in-from-right-6' : 'fade-in slide-in-from-left-6'
            )}
          >
            <div className='rounded-2xl border border-border/60 bg-card/80 p-2 shadow-sm'>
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
                        <Button
                          key={option}
                          type='button'
                          variant={gb === option ? 'default' : 'outline'}
                          className='rounded-xl'
                          onClick={() => setGb(option)}
                        >
                          {value === 1024 ? '1TB' : `${value}GB`}
                        </Button>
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
                    <Button type='button' variant={faceIdFunciona === true ? 'default' : 'outline'} onClick={() => setFaceIdFunciona(true)}>Sí</Button>
                    <Button type='button' variant={faceIdFunciona === false ? 'destructive' : 'outline'} onClick={() => setFaceIdFunciona(false)}>No</Button>
                  </div>
                </div>
              )}

              {stepKey === 'pantalla' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Pantalla funciona y está en buen estado?</Label>
                  <div className='grid grid-cols-2 gap-2'>
                    <Button type='button' variant={pantallaFunciona === true ? 'default' : 'outline'} onClick={() => setPantallaFunciona(true)}>Sí</Button>
                    <Button type='button' variant={pantallaFunciona === false ? 'destructive' : 'outline'} onClick={() => setPantallaFunciona(false)}>No</Button>
                  </div>
                </div>
              )}

              {stepKey === 'historial_piezas' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Tiene historial de pieza cambiada?</Label>
                  <div className='grid grid-cols-2 gap-2'>
                    <Button type='button' variant={historialPiezaCambiada === true ? 'default' : 'outline'} onClick={() => setHistorialPiezaCambiada(true)}>Sí</Button>
                    <Button type='button' variant={historialPiezaCambiada === false ? 'secondary' : 'outline'} onClick={() => setHistorialPiezaCambiada(false)}>No</Button>
                  </div>
                </div>
              )}

              {stepKey === 'pantalla_cambiada' && (
                <div className='space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3 backdrop-blur-sm'>
                  <Label>¿Tiene pantalla cambiada?</Label>
                  <div className='grid grid-cols-2 gap-2'>
                    <Button type='button' variant={pantallaCambiada === true ? 'default' : 'outline'} onClick={() => setPantallaCambiada(true)}>Sí</Button>
                    <Button type='button' variant={pantallaCambiada === false ? 'secondary' : 'outline'} onClick={() => setPantallaCambiada(false)}>No</Button>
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
                    <Button type='button' variant={cajaOriginal === true ? 'default' : 'outline'} onClick={() => setCajaOriginal(true)}>Sí</Button>
                    <Button type='button' variant={cajaOriginal === false ? 'secondary' : 'outline'} onClick={() => setCajaOriginal(false)}>No</Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className={cn('order-1 rounded-xl border border-border/60 bg-gradient-to-b p-2 md:order-2 md:p-3', meta.imageTheme)}>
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
                key={`${stepKey}-${imageSrc}`}
                src={imageSrc}
                alt={`Ilustración ${stepKey}`}
                fill
                className='animate-in fade-in zoom-in-95 duration-500 object-cover'
                sizes='(max-width: 768px) 100vw, 40vw'
                priority
                onError={() => {
                  setImageSrc(`/quotation-wizard/_generic/${stepKey}.svg`)
                }}
              />
            </div>
            <div className='mt-2 rounded-xl border border-white/45 bg-black/20 p-2 shadow-sm backdrop-blur-md'>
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
            <div className='mt-2 rounded-xl border border-emerald-200 bg-emerald-50/95 p-3 shadow-sm'>
              <p className='text-[11px] font-semibold uppercase tracking-wide text-emerald-800'>Cotización en vivo</p>
              {modelo ? (
                <div className='mt-2 space-y-1 text-xs text-emerald-950'>
                  <p><span className='font-semibold'>Venta referencia:</span> ${liveDraft.salePrice.toFixed(2)}</p>
                  <p><span className='font-semibold'>Base 10/10:</span> ${liveDraft.result.perfectReceive.toFixed(2)}</p>
                  <p><span className='font-semibold'>Descuentos:</span> -${liveDraft.result.totalDeduction.toFixed(2)}</p>
                  <p className='text-sm font-bold text-emerald-700'>Recibe aprox.: ${liveDraft.result.receivePrice.toFixed(2)}</p>
                  <p><span className='font-semibold'>Puntaje:</span> {liveDraft.result.score}/10</p>
                  {liveDraft.result.breakdown.length > 0 && (
                    <div className='rounded-lg border border-emerald-200 bg-white/80 p-2 text-[11px] text-emerald-900'>
                      {liveDraft.result.breakdown.map((item, index) => (
                        <p key={`${item.question_key}-${index}`}>{item.notes || item.question_key}: -${item.deduction_amount.toFixed(2)}</p>
                      ))}
                    </div>
                  )}
                  <p className='text-[11px] text-emerald-700'>Vista previa basada en precio referencial del modelo. Al aplicar, se recalcula con el precio real disponible.</p>
                </div>
              ) : (
                <p className='mt-2 text-xs text-emerald-900'>Selecciona un modelo para activar la estimación en vivo.</p>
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
          <Button type='button' variant='outline' className='rounded-xl w-full sm:w-auto' disabled={step === 0} onClick={goPrev}>
            Anterior
          </Button>
          {step < stepOrder.length - 1 ? (
            <Button type='button' className='rounded-xl w-full sm:w-auto' disabled={!canGoNext} onClick={goNext}>
              Siguiente
            </Button>
          ) : (
            <Button type='button' className='rounded-xl w-full sm:w-auto' disabled={!canGoNext} onClick={handleFinish}>
              Aplicar al cálculo
            </Button>
          )}
        </div>
      </div>
    </div>
  )

  if (mobileFullscreen && mounted) {
    return createPortal(content, document.body)
  }

  return content
}
