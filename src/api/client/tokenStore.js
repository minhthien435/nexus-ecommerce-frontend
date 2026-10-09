// Access token chỉ giữ trong bộ nhớ (không localStorage) để giảm rủi ro XSS.
// Refresh token nằm trong HTTP-Only cookie do BE quản lý, FE không đọc được.
let accessToken = null
const listeners = new Set()

export const tokenStore = {
  get: () => accessToken,
  set(token) {
    accessToken = token
    listeners.forEach((fn) => fn(token))
  },
  clear() {
    this.set(null)
  },
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}
