import type { ApiEnvelope } from '@/types'
import { ApiError } from './errors'
import { tokenStore } from './tokenStore'
import { ENDPOINTS } from '../endpoints'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

type QueryValue = string | number | boolean | null | undefined
export type QueryParams = Record<string, QueryValue>

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  params?: QueryParams
  body?: unknown
  headers?: Record<string, string>
  /** Gửi kèm access token (mặc định true) */
  auth?: boolean
  /** Tự gọi refresh rồi thử lại một lần khi dính 401 (mặc định true) */
  retry?: boolean
}

type MethodOptions = Omit<RequestOptions, 'method' | 'body'>

let refreshing: Promise<boolean> | null = null

// Gọi /auth/refresh một lần duy nhất dù nhiều request cùng dính 401
function refreshAccessToken() {
  refreshing ??= fetch(`${BASE_URL}${ENDPOINTS.auth.refresh}`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      const payload = (await res.json().catch(() => null)) as ApiEnvelope<{ accessToken: string }> | null
      if (!res.ok || !payload?.success) throw ApiError.from(payload, res.status)
      tokenStore.set(payload.data.accessToken)
      return true
    })
    .catch(() => {
      tokenStore.clear()
      window.dispatchEvent(new CustomEvent('auth:expired'))
      return false
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

function buildUrl(path: string, params?: QueryParams) {
  const query = new URLSearchParams(
    Object.entries(params ?? {})
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)]),
  ).toString()
  return `${BASE_URL}${path}${query ? `?${query}` : ''}`
}

// Một số API của BE trả { success, data: { message, data } } (bọc 2 lớp) thay vì { success, message, data }
// như API doc §1.3. Gỡ lớp thừa để code FE luôn đọc được `data` giống nhau.
function unwrapNestedData(payload: ApiEnvelope<unknown>) {
  const inner = payload.data as Record<string, unknown> | null
  if (!inner || typeof inner !== 'object' || Array.isArray(inner)) return
  const keys = Object.keys(inner)
  if (!keys.includes('data') || !keys.every((k) => k === 'data' || k === 'message')) return
  payload.message ??= inner.message as string
  payload.data = inner.data
}

// Trả về nguyên envelope { success, statusCode, message, data, meta }; lỗi thì ném ApiError
async function request<T>(
  path: string,
  { method = 'GET', params, body, headers, auth = true, retry = true }: RequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const token = auth ? tokenStore.get() : null
  let res: Response
  try {
    res = await fetch(buildUrl(path, params), {
      method,
      credentials: 'include',
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError({ statusCode: 0, errorCode: 'NETWORK_ERROR', message: 'Could not connect to server' })
  }

  const payload = (await res.json().catch(() => null)) as ApiEnvelope<T> | null

  if (res.status === 401 && auth && retry && payload?.errorCode !== 'TOKEN_REUSE_DETECTED') {
    if (await refreshAccessToken()) return request<T>(path, { method, params, body, headers, auth, retry: false })
  }
  if (!res.ok || payload?.success === false) throw ApiError.from(payload, res.status)
  if (payload) unwrapNestedData(payload)
  // Phản hồi rỗng (ví dụ 204) thì payload là null, giữ nguyên hành vi cũ
  return payload as ApiEnvelope<T>
}

export const http = {
  get: <T>(path: string, options?: MethodOptions) => request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: MethodOptions) =>
    request<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: MethodOptions) =>
    request<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: MethodOptions) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: MethodOptions) => request<T>(path, { ...options, method: 'DELETE' }),
}
