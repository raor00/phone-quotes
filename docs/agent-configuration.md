# Agent and Deployment Configuration

Este documento resume la configuración mínima para operar `phone-quotes` de forma consistente en local y en despliegue.

## Environment variables

Crear `.env.local` basado en `.env.example`:

```bash
cp .env.example .env.local
```

Variables requeridas:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Variables E2E staging/local:

- `PLAYWRIGHT_BASE_URL`
- `E2E_TARGET` (`staging` | `local`)
- `E2E_OPERATOR_EMAIL`
- `E2E_OPERATOR_PASSWORD`
- `E2E_EXPECTED_STORE_ID`
- `SUPABASE_SERVICE_ROLE_KEY` (obligatoria para cleanup staging)

## Base schema setup

Aplicar la migración principal:

- `supabase/migrations/20260420_init_schema.sql`

## Local quality gates (sin build)

Ejecutar estas validaciones antes de abrir PR:

```bash
npm run lint
npm run check-types
npm test
```

## E2E contract (Playwright)

El suite E2E usa `auth.setup` para crear `playwright/.auth/operator.json` en runtime y luego ejecutar smoke specs `local` / `staging`.

Comandos principales:

```bash
npm run e2e:staging
npm run e2e:local
E2E_QUOTE_TAG='[E2E:<runId>]' npm run e2e:cleanup
```

Reglas operativas:

- Todas las cotizaciones E2E deben incluir `observaciones` con prefijo `[E2E:<runId>]`.
- `cliente_nombre` debe empezar con `E2E` para facilitar filtro cruzado.
- Si no hay `SUPABASE_SERVICE_ROLE_KEY`, cleanup staging debe bloquearse explícitamente.

## Deploy hardening (Vercel)

El repositorio incluye `vercel.json` con headers mínimos de hardening para producción:

- `Strict-Transport-Security`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Content-Security-Policy` con `default-src 'self'` y `upgrade-insecure-requests`

Notas:

- Mantener recursos por HTTPS (sin mixed content).
- Si se agregan dominios externos (analytics, CDNs), actualizar `connect-src`/`img-src` en la CSP antes de deploy.

## TypeScript hardening status

- Activo: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `useUnknownInCatchVariables`, `allowJs: false`.
- Mantener `npm run check-types` como gate obligatorio para evitar regresiones en payloads opcionales y contratos API.

## Troubleshooting rápido

- Si `npm run lint` falla por configuración de ESLint, verificar que `eslint-config-next` esté instalado.
- Si hay errores de conexión a Supabase, validar URL y anon key en `.env.local`.
