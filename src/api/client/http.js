import { ApiError } from './errors'
import { tokenStore } from './tokenStore'
import { ENDPOINTS } from '../endpoints'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

let refreshing = null

// Gọi /auth/refresh một lần duy nhất dù nhiều request cùng dính 401
function refreshAccessToken() {
  refreshing ??= fetch(`${BASE_URL}${ENDPOINTS.auth.refresh}`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      const payload = await res.json().catch(() => null)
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

function buildUrl(path, params) {
  const query = new URLSearchParams(
    Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ).toString()
  return `${BASE_URL}${path}${query ? `?${query}` : ''}`
}

// Trả về nguyên envelope { success, statusCode, message, data, meta }; lỗi thì ném ApiError
async function request(path, { method = 'GET', params, body, headers, auth = true, retry = true } = {}) {
  const token = auth ? tokenStore.get() : null
  let res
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

  const payload = await res.json().catch(() => null)

  if (res.status === 401 && auth && retry && payload?.errorCode !== 'TOKEN_REUSE_DETECTED') {
    if (await refreshAccessToken()) return request(path, { method, params, body, headers, auth, retry: false })
  }
  if (!res.ok || payload?.success === false) throw ApiError.from(payload, res.status)
  return payload
}

export const http = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
}
