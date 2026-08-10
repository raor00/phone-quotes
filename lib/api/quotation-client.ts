import type {
  CalculateQuotationRequest,
  CalculateQuotationResponse,
  CreateQuotationResponse,
  ListQuotationsResponse,
  ListQuotationImageAssetsResponse,
  LoadQuotationResponse,
  ParseSocialRequest,
  ParseSocialResponse,
  ReferencePriceResponse,
  SaveQuotationRequest,
  UpdateQuotationRequest,
} from '@/lib/api/contracts'
import { ApiError, isApiErrorBody } from '@/lib/api/errors'

async function apiFetch<TReq, TRes>(url: string, init?: Omit<RequestInit, 'body'> & { body?: TReq }): Promise<TRes> {
  const { body: extractedBody, ...rest } = init ?? {}
  void extractedBody
  const body = init && 'body' in init ? init.body : undefined

  const requestInit: RequestInit = {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  }

  if (body !== undefined) {
    requestInit.body = JSON.stringify(body)
  }

  const response = await fetch(url, requestInit)

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    if (isApiErrorBody(payload)) {
      throw new ApiError(payload.error.message, response.status, payload.error.code, payload.error.fieldErrors)
    }
    throw new ApiError('Error de comunicación con el servidor', response.status)
  }

  return payload as TRes
}

export const quotationApi = {
  calculate(body: CalculateQuotationRequest) {
    return apiFetch<CalculateQuotationRequest, CalculateQuotationResponse>('/api/quotations/calculate', {
      method: 'POST',
      body,
    })
  },

  parseSocial(body: ParseSocialRequest) {
    return apiFetch<ParseSocialRequest, ParseSocialResponse>('/api/quotations/parse-social', {
      method: 'POST',
      body,
    })
  },

  listRecent(limit = 20) {
    return apiFetch<undefined, ListQuotationsResponse>(`/api/quotations?limit=${limit}`, {
      method: 'GET',
    })
  },

  create(body: SaveQuotationRequest) {
    return apiFetch<SaveQuotationRequest, CreateQuotationResponse>('/api/quotations', {
      method: 'POST',
      body,
    })
  },

  save(body: SaveQuotationRequest) {
    return apiFetch<SaveQuotationRequest, CreateQuotationResponse>('/api/quotations', {
      method: 'POST',
      body,
    })
  },

  getById(id: string) {
    return apiFetch<undefined, LoadQuotationResponse>(`/api/quotations/${id}`, {
      method: 'GET',
    })
  },

  load(id: string) {
    return apiFetch<undefined, LoadQuotationResponse>(`/api/quotations/${id}`, {
      method: 'GET',
    })
  },

  update(id: string, body: UpdateQuotationRequest) {
    return apiFetch<UpdateQuotationRequest, LoadQuotationResponse>(`/api/quotations/${id}`, {
      method: 'PUT',
      body,
    })
  },

  getReferencePrice(params: { model: string; gb?: number; storeId?: string }) {
    const query = new URLSearchParams({
      model: params.model,
    })

    if (typeof params.gb === 'number') {
      query.set('gb', String(params.gb))
    }

    if (params.storeId) {
      query.set('storeId', params.storeId)
    }

    return apiFetch<undefined, ReferencePriceResponse>(`/api/quotations/reference-price?${query.toString()}`, {
      method: 'GET',
    })
  },

  listImageAssets() {
    return apiFetch<undefined, ListQuotationImageAssetsResponse>('/api/quotations/image-assets', {
      method: 'GET',
    })
  },
}
