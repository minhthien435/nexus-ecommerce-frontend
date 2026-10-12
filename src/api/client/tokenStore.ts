// Access token chỉ giữ trong bộ nhớ (không localStorage) để giảm rủi ro XSS.
// Refresh token nằm trong HTTP-Only cookie do BE quản lý, FE không đọc được.
type TokenListener = (token: string | null) => void

let accessToken: string | null = null
const listeners = new Set<TokenListener>()

export const tokenStore = {
  get: () => accessToken,
  set(token: string | null) {
    accessToken = token
    listeners.forEach((fn) => fn(token))
  },
  clear() {
    this.set(null)
  },
  subscribe(fn: TokenListener) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
}
