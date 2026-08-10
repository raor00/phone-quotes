'use client'

import { FileText, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { QuotationRecordDto } from '@/lib/api/contracts'

interface RecentQuotationsProps {
  recent: QuotationRecordDto[]
  onPrint: (row: QuotationRecordDto) => void
}

export function RecentQuotations({ recent, onPrint }: RecentQuotationsProps) {
  return (
    <section data-testid='recent-quotations' className='liquid-chart rounded-2xl overflow-hidden'>
      <div className='border-b border-border/60 p-5'>
        <div className='flex items-center gap-2'>
          <FileText className='h-4 w-4 text-primary' />
          <h2 className='text-sm font-bold uppercase tracking-wide text-foreground'>Ultimas cotizaciones</h2>
        </div>
        <p className='mt-1 text-xs text-muted-foreground'>
          Historial operativo para reimpresión rápida y verificación en tienda.
        </p>
      </div>

      {recent.length === 0 ? (
        <p className='p-5 text-center text-sm text-muted-foreground'>Sin cotizaciones registradas</p>
      ) : (
        <>
          <div className='hidden md:block overflow-x-auto'>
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
                {recent.map((row) => (
                  <TableRow key={row.id} data-testid={`recent-quotation-row-${row.id}`}>
                    <TableCell className='text-xs'>{row.fecha}</TableCell>
                    <TableCell className='text-xs'>{row.cliente_nombre}</TableCell>
                    <TableCell className='text-xs'>{row.vendedor_nombre}</TableCell>
                    <TableCell className='text-xs'>{row.modelo} {row.gb === 1024 ? '1TB' : `${row.gb}GB`}</TableCell>
                    <TableCell className='font-semibold text-emerald-700'>${Number(row.precio_recepcion).toFixed(2)}</TableCell>
                    <TableCell>
                      <Button data-testid={`recent-quotation-print-${row.id}`} size='sm' variant='outline' className='rounded-xl' onClick={() => onPrint(row)}>
                        <Printer className='mr-1 h-3.5 w-3.5' />
                        Imprimir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className='space-y-3 p-4 md:hidden'>
            {recent.map((row) => (
              <article key={`mobile-${row.id}`} className='rounded-xl border border-border/60 bg-background/80 p-3 shadow-sm'>
                <div className='flex items-start justify-between gap-3'>
                  <div>
                    <p className='text-xs text-muted-foreground'>{row.fecha}</p>
                    <p className='text-sm font-semibold text-foreground'>{row.cliente_nombre}</p>
                    <p className='text-xs text-muted-foreground'>Vendedor: {row.vendedor_nombre}</p>
                  </div>
                  <p className='text-sm font-semibold text-emerald-700'>${Number(row.precio_recepcion).toFixed(2)}</p>
                </div>
                <p className='mt-2 text-xs text-foreground'>
                  {row.modelo} {row.gb === 1024 ? '1TB' : `${row.gb}GB`}
                </p>
                <Button size='sm' variant='outline' className='mt-3 w-full rounded-xl' onClick={() => onPrint(row)}>
                  <Printer className='mr-1 h-3.5 w-3.5' />
                  Imprimir
                </Button>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
