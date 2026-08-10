import './globals.css'
import type { ReactNode } from 'react'
import { AppProviders } from '@/components/providers/app-providers'

export const metadata = {
  title: 'Phone Quotes',
  description: 'Sistema de cotizaciones para iPhone',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang='es'>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
