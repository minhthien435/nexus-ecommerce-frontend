// Access token chỉ giữ trong bộ nhớ (không localStorage) để giảm rủi ro XSS.
// Refresh token nằm trong HTTP-Only cookie do BE quản lý, FE không đọc được.
type TokenListener = (token: string | null) => void

let accessToken: string | null = null
const listeners = new Set<TokenListener>()

// Cờ "máy này đang có phiên đăng nhập" (chỉ có / không, KHÔNG chứa token). JS không đọc được cookie HttpOnly,
// nên nhờ cờ này để khách mở trang không phải gọi POST /auth/refresh (lần nào cũng 401).
// Có token thì bật, xoá token (đăng xuất, hết phiên) thì tắt.
const SESSION_HINT_KEY = 'nexus:has-session'

function writeSessionHint(on: boolean) {
  try {
    if (on) localStorage.setItem(SESSION_HINT_KEY, '1')
    else localStorage.removeItem(SESSION_HINT_KEY)
  } catch {
    // Trình duyệt chặn localStorage: bỏ qua, lần sau vẫn gọi refresh như cũ
  }
}

export const tokenStore = {
  get: () => accessToken,
  set(token: string | null) {
    accessToken = token
    writeSessionHint(token !== null)
    listeners.forEach((fn) => fn(token))
  },
  /** Có thể đang có phiên đăng nhập không. Không đọc được localStorage thì trả true để vẫn thử refresh. */
  mightHaveSession() {
    try {
      return localStorage.getItem(SESSION_HINT_KEY) === '1'
    } catch {
      return true
    }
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
