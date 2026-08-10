export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'DB_ERROR'
  | 'INTERNAL_ERROR'

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode
    message: string
    fieldErrors?: Record<string, string[]>
  }
}

export class ApiError extends Error {
  status: number
  code: ApiErrorCode
  fieldErrors: Record<string, string[]> | undefined

  constructor(message: string, status: number, code: ApiErrorCode = 'INTERNAL_ERROR', fieldErrors?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!value || typeof value !== 'object') return false
  const raw = value as { error?: unknown }
  if (!raw.error || typeof raw.error !== 'object') return false
  const error = raw.error as { code?: unknown; message?: unknown }
  return typeof error.code === 'string' && typeof error.message === 'string'
}
