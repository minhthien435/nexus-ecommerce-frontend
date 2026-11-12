import axios, { type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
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

// Thêm cờ riêng vào config của axios. Không dùng tên `auth` vì axios đã có `auth` (Basic Auth).
declare module 'axios' {
  interface AxiosRequestConfig {
    /** Không gắn access token (API công khai, đăng nhập, refresh) */
    skipAuth?: boolean
    /** Dính 401 thì báo lỗi luôn, không refresh rồi thử lại */
    skipRefresh?: boolean
  }
}

// Bỏ tham số rỗng: không gửi "keyword=" hay "brand=" lên BE
function cleanParams(params?: QueryParams) {
  return Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== ''))
}

const api = axios.create({
  baseURL: BASE_URL,
  // FE (5173) và BE (3000) chung origin qua proxy của Vite; cookie refreshToken cần đi kèm request
  withCredentials: true,
})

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

// Request dính 401: làm mới access token rồi thử lại. CHỈ đăng xuất khi BE nói phiên hết hạn (401 / 403).
// Refresh lỗi vì mất mạng, BE đang khởi động lại, DB quá tải (5xx): giữ phiên, request này báo lỗi,
// lần sau tự refresh lại. Trước đây lỗi nào cũng đăng xuất nên thỉnh thoảng bị "out nick" vô cớ.
function refreshAccessToken() {
  return refreshSession()
    .then(({ data }) => {
      tokenStore.set(data.accessToken)
      return true
    })
    .catch((error: unknown) => {
      const status = error instanceof ApiError ? error.statusCode : 0
      if (status === 401 || status === 403) {
        tokenStore.clear()
        window.dispatchEvent(new CustomEvent('auth:expired'))
      } else {
        console.warn('[auth] Could not refresh the session right now, keeping it', error)
      }
      return false
    })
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

// Phản hồi rỗng (ví dụ 204) hoặc không phải JSON thì axios trả chuỗi: coi như không có payload
const toPayload = (data: unknown) => (data && typeof data === 'object' ? (data as ApiEnvelope<unknown>) : null)

// ---- Interceptor: mọi request đều đi qua 2 chỗ này ----

// Trước khi gửi: gắn access token, trừ API công khai / đăng nhập / refresh
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = config.skipAuth ? null : tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  // Mã 2xx nhưng BE vẫn có thể báo success: false
  (res: AxiosResponse) => {
    const payload = toPayload(res.data)
    if (payload?.success === false) throw ApiError.from(payload, res.status)
    if (payload) unwrapNestedData(payload)
    res.data = payload
    return res
  },
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) throw error
    // Không có response: mất mạng, BE tắt, bị chặn CORS
    if (!error.response || !error.config) {
      throw new ApiError({ statusCode: 0, errorCode: 'NETWORK_ERROR', message: 'Could not connect to server' })
    }
    const { config, response } = error
    const payload = toPayload(response.data)

    // 401: làm mới access token rồi gửi lại đúng request đó MỘT lần (lần gửi lại có skipRefresh nên không lặp)
    if (response.status === 401 && !config.skipAuth && !config.skipRefresh && payload?.errorCode !== 'TOKEN_REUSE_DETECTED') {
      if (await refreshAccessToken()) return api.request({ ...config, skipRefresh: true })
    }
    throw ApiError.from(payload, response.status)
  },
)

// Trả về nguyên envelope { success, statusCode, message, data, meta }; lỗi thì ném ApiError
async function request<T>(
  path: string,
  { method = 'GET', params, body, headers, auth = true, retry = true }: RequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const res = await api.request<ApiEnvelope<T>>({
    url: path,
    method,
    params: cleanParams(params),
    data: body,
    headers,
    skipAuth: !auth,
    skipRefresh: !retry,
  })
  return res.data
}

// In-flight deduplication cache cho toan bo cac GET requests tren Frontend:
// Neu 2 hay nhieu components (hoac do React StrictMode) cung goi 1 API GET giong nhau
// trong luc request truoc chua hoan tat, tat ca se dung chung 1 Promise duy nhat.
// Sau khi request xong (.finally), Promise duoc xoa ngay de cac lan goi sau van lay du lieu moi.
const inFlightGetRequests = new Map<string, Promise<unknown>>()

function getWithDeduplication<T>(path: string, options?: MethodOptions): Promise<ApiEnvelope<T>> {
  const queryStr = JSON.stringify(cleanParams(options?.params))
  const key = `${path}::${queryStr}::auth=${options?.auth ?? true}`

  const existing = inFlightGetRequests.get(key)
  if (existing) {
    return existing as Promise<ApiEnvelope<T>>
  }

  const promise = request<T>(path, { ...options, method: 'GET' }).finally(() => {
    inFlightGetRequests.delete(key)
  })

  inFlightGetRequests.set(key, promise)
  return promise
}

export const http = {
  get: getWithDeduplication,
  post: <T>(path: string, body?: unknown, options?: MethodOptions) =>
    request<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: MethodOptions) =>
    request<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: MethodOptions) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: MethodOptions) => request<T>(path, { ...options, method: 'DELETE' }),
}
