'use client'

import { Bot, FileText, MessageSquareText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type QuotationMode = 'manual' | 'social' | 'wizard'

interface ModeSwitcherProps {
  mode: QuotationMode
  disabled?: boolean
  onModeChange: (mode: QuotationMode) => void
  stickyClassName?: string
}

const modeCards: Array<{
  value: QuotationMode
  title: string
  helper: string
  icon: typeof Bot
}> = [
  {
    value: 'wizard',
    title: 'Wizard dinámico',
    helper: 'Guía paso a paso con estimación en vivo.',
    icon: Bot,
  },
  {
    value: 'manual',
    title: 'Formulario manual',
    helper: 'Panel operativo para revisar, imprimir y guardar.',
    icon: FileText,
  },
  {
    value: 'social',
    title: 'Pegar formulario de redes',
    helper: 'Parsea texto social y aplica datos al flujo.',
    icon: MessageSquareText,
  },
]

export function ModeSwitcher({ mode, disabled = false, onModeChange, stickyClassName }: ModeSwitcherProps) {
  return (
    <div data-testid='quote-mode-switcher' className={cn('grid grid-cols-1 gap-2 sm:grid-cols-3', stickyClassName)}>
      {modeCards.map((item) => {
        const Icon = item.icon
        const active = mode === item.value

        return (
          <Button
            key={item.value}
            data-testid={`quote-mode-${item.value}`}
            type='button'
            variant={active ? 'default' : 'outline'}
            className={cn(
              'h-auto rounded-xl p-3 text-left',
              active ? 'border-primary shadow-sm' : ''
            )}
            onClick={() => onModeChange(item.value)}
            disabled={disabled}
            aria-pressed={active}
          >
            <div className='flex w-full items-start justify-between gap-2'>
              <div className='space-y-1'>
                <p className='flex items-center gap-2 text-sm font-semibold'>
                  <Icon className='h-4 w-4' aria-hidden='true' />
                  {item.title}
                </p>
                <p className={cn('text-xs', active ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                  {item.helper}
                </p>
              </div>
              {active && (
                <span className='rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary'>
                  Modo activo
                </span>
              )}
            </div>
          </Button>
        )
      })}
    </div>
  )
}
