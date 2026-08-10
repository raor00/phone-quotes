import type { NextRequest } from 'next/server'
import { requireMiddlewareAuth } from '@/lib/server-session'

export async function middleware(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith('/api/quotations')) {
    return
  }

  return requireMiddlewareAuth(request)
}

export const config = {
  matcher: ['/api/quotations/:path*'],
}
