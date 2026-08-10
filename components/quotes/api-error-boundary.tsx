'use client'

import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

interface ApiErrorBoundaryProps {
  children: ReactNode
  title?: string
}

interface ApiErrorBoundaryState {
  hasError: boolean
}

export class ApiErrorBoundary extends Component<ApiErrorBoundaryProps, ApiErrorBoundaryState> {
  constructor(props: ApiErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ApiErrorBoundaryState {
    return { hasError: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    void error
    void info
    // Boundary visual de recuperación para evitar crash del wizard/panel.
  }

  private reset = () => {
    this.setState({ hasError: false })
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className='rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900'>
        <p className='font-semibold'>{this.props.title || 'No se pudo renderizar el panel de cotización'}</p>
        <p className='mt-1'>Ocurrió un error inesperado en la UI. Puedes reintentar sin perder la sesión.</p>
        <Button type='button' variant='outline' className='mt-3 rounded-xl border-rose-300 bg-white' onClick={this.reset}>
          Reintentar render
        </Button>
      </div>
    )
  }
}
