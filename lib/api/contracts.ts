import { z } from 'zod'

export const quotationFaultsSchema = z.object({
  pantalla: z.boolean(),
  bateria: z.boolean(),
  faceId: z.boolean(),
  camara: z.boolean(),
  tapaTrasera: z.boolean(),
  botones: z.boolean(),
  parlantesMic: z.boolean(),
  puertoCarga: z.boolean(),
  senal: z.boolean(),
  danoAgua: z.boolean(),
  noEnciende: z.boolean(),
})

export const quotationAnswersSchema = z.object({
  faceIdFunciona: z.boolean().optional(),
  historialPiezaCambiada: z.boolean().optional(),
  pantallaCambiada: z.boolean().optional(),
  cajaOriginal: z.boolean().nullable().optional(),
  detallesFisicos: z.string().optional(),
})

export const quotationRuleBreakdownSchema = z.object({
  rule_id: z.string().nullable().optional(),
  question_key: z.string(),
  deduction_type: z.enum(['percent', 'fixed']),
  deduction_value: z.number(),
  deduction_amount: z.number(),
  notes: z.string().nullable().optional(),
})

export const quotationEngineResultSchema = z.object({
  perfectReceive: z.number(),
  totalDeduction: z.number(),
  receivePrice: z.number(),
  score: z.number(),
  breakdown: z.array(quotationRuleBreakdownSchema),
})

export const wizardSnapshotSchema = z.object({
  gb: z.string().optional(),
  observaciones: z.string().optional(),
  step: z.string().optional(),
  stepIndex: z.number().int().nonnegative().optional(),
  completedSteps: z.number().int().nonnegative().optional(),
  totalSteps: z.number().int().positive().optional(),
})

export const calculateQuotationRequestSchema = z.object({
  model: z.string().min(1, 'El modelo es requerido'),
  salePrice: z.number().positive('El precio de venta debe ser mayor a 0'),
  batteryPercent: z.number().min(0).max(100),
  faults: quotationFaultsSchema,
  answers: quotationAnswersSchema.default({}),
  wizard: wizardSnapshotSchema.optional(),
})

export const calculateQuotationResponseSchema = z.object({
  result: quotationEngineResultSchema,
})

export const parseSocialRequestSchema = z.object({
  text: z.string().min(1, 'El texto del formulario no puede estar vacío'),
})

export const socialParseFieldsSchema = z.object({
  modelo: z.string().optional(),
  gb: z.number().optional(),
  bateria: z.number().optional(),
  faceIdFunciona: z.boolean().optional(),
  historialPiezaCambiada: z.boolean().optional(),
  pantallaCambiada: z.boolean().optional(),
  detallesFisicos: z.string().optional(),
  cajaOriginal: z.boolean().nullable().optional(),
})

export const parseSocialResponseSchema = z.object({
  parsed: z.object({
    fields: socialParseFieldsSchema,
    warnings: z.array(z.string()),
    missing: z.array(z.string()),
    faults: quotationFaultsSchema,
  }),
})

export const saveQuotationRequestSchema = z.object({
  fecha: z.string().min(1),
  cliente_nombre: z.string().min(1),
  cliente_cedula: z.string().min(1),
  vendedor_nombre: z.string().min(1),
  tienda: z.string().min(1),
  imei: z.string().regex(/^\d{15}$/, 'IMEI inválido'),
  modelo: z.string().min(1),
  gb: z.number().int().positive(),
  bateria: z.number().min(0).max(100),
  precio_venta_referencia: z.number().positive(),
  precio_recepcion: z.number().min(0),
  puntaje: z.number().min(0).max(10),
  detalles: z.record(z.string(), z.unknown()).default({}),
  observaciones: z.string().nullable().optional(),
})

export const updateQuotationRequestSchema = z
  .object({
    fecha: z.string().min(1).optional(),
    cliente_nombre: z.string().min(1).optional(),
    cliente_cedula: z.string().min(1).optional(),
    vendedor_nombre: z.string().min(1).optional(),
    imei: z.string().regex(/^\d{15}$/, 'IMEI inválido').optional(),
    modelo: z.string().min(1).optional(),
    gb: z.number().int().positive().optional(),
    bateria: z.number().min(0).max(100).optional(),
    precio_venta_referencia: z.number().positive().optional(),
    precio_recepcion: z.number().min(0).optional(),
    puntaje: z.number().min(0).max(10).optional(),
    detalles: z.record(z.string(), z.unknown()).optional(),
    observaciones: z.string().nullable().optional(),
  })
  .refine((payload) => Object.keys(payload).length > 0, {
    message: 'Debe enviar al menos un campo para actualizar',
  })

export const quotationRecordSchema = z.object({
  id: z.string(),
  fecha: z.string(),
  cliente_nombre: z.string(),
  cliente_cedula: z.string(),
  vendedor_nombre: z.string(),
  tienda: z.string(),
  imei: z.string(),
  modelo: z.string(),
  gb: z.number(),
  bateria: z.number(),
  precio_venta_referencia: z.number(),
  precio_recepcion: z.number(),
  puntaje: z.number(),
  detalles: z.record(z.string(), z.unknown()),
  observaciones: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string().optional(),
})

export const createQuotationResponseSchema = z.object({
  quotationId: z.string(),
  quotation: quotationRecordSchema,
})

export const loadQuotationResponseSchema = z.object({
  quotation: quotationRecordSchema,
})

export const listQuotationsResponseSchema = z.object({
  quotations: z.array(quotationRecordSchema),
})

export const listQuotationsQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(100).default(20),
})

export const referencePriceQuerySchema = z.object({
  model: z.string().min(1, 'El modelo es requerido'),
  gb: z.coerce.number().int().positive().optional(),
  storeId: z.string().uuid().optional(),
})

export const referencePriceResponseSchema = z.object({
  model: z.string(),
  gb: z.number().int().positive().nullable(),
  averagePrice: z.number().positive().nullable(),
  sampleSize: z.number().int().nonnegative(),
})

export const quotationImageAssetSchema = z.object({
  model: z.string(),
  question_key: z.string(),
  asset_path: z.string(),
})

export const listQuotationImageAssetsResponseSchema = z.object({
  assets: z.array(quotationImageAssetSchema),
})

export type QuotationFaultsDto = z.infer<typeof quotationFaultsSchema>
export type QuotationAnswersDto = z.infer<typeof quotationAnswersSchema>
export type QuotationEngineResultDto = z.infer<typeof quotationEngineResultSchema>
export type CalculateQuotationRequest = z.infer<typeof calculateQuotationRequestSchema>
export type CalculateQuotationResponse = z.infer<typeof calculateQuotationResponseSchema>
export type ParseSocialRequest = z.infer<typeof parseSocialRequestSchema>
export type ParseSocialResponse = z.infer<typeof parseSocialResponseSchema>
export type SaveQuotationRequest = z.infer<typeof saveQuotationRequestSchema>
export type UpdateQuotationRequest = z.infer<typeof updateQuotationRequestSchema>
export type QuotationRecordDto = z.infer<typeof quotationRecordSchema>
export type CreateQuotationResponse = z.infer<typeof createQuotationResponseSchema>
export type SaveQuotationResponse = z.infer<typeof createQuotationResponseSchema>
export type LoadQuotationResponse = z.infer<typeof loadQuotationResponseSchema>
export type ListQuotationsResponse = z.infer<typeof listQuotationsResponseSchema>
export type ReferencePriceResponse = z.infer<typeof referencePriceResponseSchema>
export type QuotationImageAssetDto = z.infer<typeof quotationImageAssetSchema>
export type ListQuotationImageAssetsResponse = z.infer<typeof listQuotationImageAssetsResponseSchema>
