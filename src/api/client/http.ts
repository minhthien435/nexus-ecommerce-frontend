import type { ApiEnvelope, RefreshResult } from '@/types'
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

let refreshing: Promise<ApiEnvelope<RefreshResult>> | null = null

/**
 * Gọi /auth/refresh, nhưng KHÔNG BAO GIỜ gửi 2 yêu cầu cùng lúc: ai gọi trong lúc đang có yêu cầu dở
 * thì dùng chung kết quả. BE xoay vòng refresh token (mỗi token dùng 1 lần) và coi token cũ bị gửi lại là
 * bị đánh cắp, huỷ cả phiên. Hai yêu cầu song song (mở trang + request dính 401, nhiều request cùng dính 401,
 * StrictMode chạy effect 2 lần) sẽ làm mất phiên ở lần mở trang sau.
 */
export function refreshSession() {
  refreshing ??= runAcrossTabsOneAtATime(() =>
    request<RefreshResult>(ENDPOINTS.auth.refresh, { method: 'POST', auth: false, retry: false }),
  ).finally(() => {
    refreshing = null
  })
  return refreshing
}

// Nhiều tab mở cùng lúc cũng phải refresh lần lượt: tab sau chờ tab trước nhận xong cookie mới rồi mới gửi.
// Web Locks API dùng chung giữa các tab cùng origin; trình duyệt cũ không có thì chạy thẳng.
function runAcrossTabsOneAtATime<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks) return task()
  return navigator.locks.request('nexus-auth-refresh', task) as Promise<T>
}

// Request dính 401: làm mới access token rồi thử lại. Hết phiên thì báo cho AuthProvider.
function refreshAccessToken() {
  return refreshSession()
    .then(({ data }) => {
      tokenStore.set(data.accessToken)
      return true
    })
    .catch(() => {
      tokenStore.clear()
      window.dispatchEvent(new CustomEvent('auth:expired'))
      return false
    })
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
