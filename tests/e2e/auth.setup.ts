import fs from 'node:fs'
import path from 'node:path'
import { test as setup, expect } from '@playwright/test'
import { parseE2EEnv } from '@/tests/e2e/fixtures/env'

function deriveSupabaseProjectRef(supabaseUrl: string): string {
  const url = new URL(supabaseUrl)
  return url.hostname.split('.')[0] || ''
}

setup('bootstrap authenticated storage state', async ({ page, context }) => {
  const env = parseE2EEnv(process.env)

  const tokenResponse = await page.request.post(`${env.supabaseUrl}/auth/v1/token?grant_type=password`, {
    headers: {
      apikey: env.supabaseAnonKey,
      'Content-Type': 'application/json',
    },
    data: {
      email: env.operatorEmail,
      password: env.operatorPassword,
    },
  })

  expect(tokenResponse.ok()).toBeTruthy()

  const payload = await tokenResponse.json() as {
    access_token: string
    refresh_token: string
    token_type: string
    expires_in: number
    user: { id: string; email?: string }
  }

  const projectRef = deriveSupabaseProjectRef(env.supabaseUrl)
  const storageKey = `sb-${projectRef}-auth-token`

  await page.goto(env.baseUrl, { waitUntil: 'domcontentloaded' })
  await page.evaluate(({ key, session }) => {
    window.localStorage.setItem(key, JSON.stringify(session))
  }, {
    key: storageKey,
    session: payload,
  })

  const authDir = path.join(process.cwd(), 'playwright/.auth')
  fs.mkdirSync(authDir, { recursive: true })
  await context.storageState({ path: path.join(authDir, 'operator.json') })
})
