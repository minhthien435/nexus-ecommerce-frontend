// Auth gọi BE thật theo API doc §3.1
import type {
  ForgotPasswordBody,
  ForgotPasswordResult,
  LoginBody,
  LoginResult,
  RefreshResult,
  RegisterBody,
  RegisterResult,
  ResetPasswordBody,
  User,
  VerifyOtpBody,
} from '@/types'
import { ApiError } from './client/errors'
import { http, refreshSession } from './client/http'
import { toTrustLevelKey } from '@/utils/trustLevel'
import { tokenStore } from './client/tokenStore'
import { ENDPOINTS } from './endpoints'
import { guestCartItemsForLogin, rememberCartMerge } from './guestCart'

// RegisterDto của BE chỉ nhận email, password, fullName, phone (tuỳ chọn, 10 chữ số) và bật forbidNonWhitelisted:
// gửi thừa trường nào là bị từ chối. Form vẫn dùng phoneNumber, confirmPassword; đổi tên và bỏ trường thừa ở đây.
// Xem THUC_TAP/Huong_dan_sua_loi_payload_dang_ky_FE_BE.docx
export async function register(body: RegisterBody) {
  const payload = {
    email: body.email.trim(),
    password: body.password,
    fullName: body.fullName.trim(),
    ...(body.phoneNumber && { phone: body.phoneNumber }),
  }
  try {
    const { data } = await http.post<RegisterResult>(ENDPOINTS.auth.register, payload, { auth: false })
    return data
  } catch (error) {
    // BE báo lỗi theo tên trường của BE (phone); đổi lại tên trường của form để lỗi hiện đúng dưới ô nhập
    if (error instanceof ApiError) {
      error.errors = error.errors.map((e) => (e.field === 'phone' ? { ...e, field: 'phoneNumber' } : e))
    }
    throw error
  }
}

// Đăng nhập kèm giỏ của khách (NEX-204 AC-3): BE gộp vào giỏ tài khoản và trả kết quả trong cartMerge
export async function login(body: LoginBody) {
  const guestCartItems = guestCartItemsForLogin()
  const { data } = await http.post<LoginResult>(ENDPOINTS.auth.login, { ...body, ...(guestCartItems && { guestCartItems }) }, { auth: false })
  tokenStore.set(data.accessToken)
  rememberCartMerge(data.cartMerge)
  return data
}

export async function loginWithGoogle(credential: string) {
  const guestCartItems = guestCartItemsForLogin()
  const { data } = await http.post<LoginResult>(ENDPOINTS.auth.googleLogin, { credential, ...(guestCartItems && { guestCartItems }) }, { auth: false })
  tokenStore.set(data.accessToken)
  rememberCartMerge(data.cartMerge)
  return data
}

// Dùng chung một yêu cầu refresh với http client (không bao giờ gửi 2 yêu cầu song song, xem refreshSession)
export async function refresh(): Promise<RefreshResult> {
  const { data } = await refreshSession()
  tokenStore.set(data.accessToken)
  return data
}

export async function logout() {
  try {
    await http.post<null>(ENDPOINTS.auth.logout)
  } finally {
    tokenStore.clear()
  }
  return null
}

// GET /auth/me và PATCH /users/profile trả số điện thoại tên `phone`; FE dùng `phoneNumber` (giống form đăng ký).
// trustLevel BE dùng thang VERIFIED_ELITE / TRUSTED / STANDARD / UNTRUSTED: đổi sang thang hiển thị của FE
export function toUser(raw: Omit<User, 'trustLevel'> & { phone?: string | null; trustLevel?: string | null }): User {
  const { phone, ...user } = raw
  return {
    ...user,
    phoneNumber: user.phoneNumber ?? phone ?? '',
    avatarUrl: user.avatarUrl ?? null,
    trustLevel: toTrustLevelKey(user.trustLevel),
  }
}

export async function getMe() {
  const { data } = await http.get<User & { phone?: string | null }>(ENDPOINTS.auth.me)
  return toUser(data)
}

// Gọi một lần khi mở app: lấy lại access token từ cookie refresh rồi tải user. Trả về user hoặc null.
// Lỗi tạm thời (mất mạng, BE đang khởi động lại, DB quá tải 5xx): thử lại sau 1,5 giây rồi 3 giây
// trước khi coi như chưa đăng nhập. Không thử lại 401 / 403 (phiên hết hạn thật).
const RESTORE_RETRY_DELAYS_MS = [1500, 3000]
const isTransient = (error: unknown) =>
  !(error instanceof ApiError) || error.statusCode === 0 || error.statusCode >= 500

export async function restoreSession(): Promise<User | null> {
  // BE xoay vòng refresh token (mỗi token 1 lần): refresh xong rồi thì lần thử lại chỉ gọi lại getMe
  let refreshed = false
  for (let attempt = 0; ; attempt++) {
    try {
      if (!refreshed) {
        await refresh()
        refreshed = true
      }
      return await getMe()
    } catch (error) {
      const delay = RESTORE_RETRY_DELAYS_MS[attempt]
      if (isTransient(error) && delay !== undefined) {
        await new Promise((resolve) => setTimeout(resolve, delay))
        continue
      }
      // Cookie hết hạn / không còn: tắt cờ phiên để lần mở trang sau khỏi gọi refresh.
      // Vẫn lỗi mạng / 5xx sau khi thử lại: giữ cờ, lần sau thử lại.
      if (error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403)) tokenStore.clear()
      return null
    }
  }
}

export async function forgotPassword(body: ForgotPasswordBody) {
  const { data } = await http.post<ForgotPasswordResult>(ENDPOINTS.auth.forgotPassword, body, { auth: false })
  return data
}

export async function verifyResetOtp(body: VerifyOtpBody) {
  const { data } = await http.post<{ resetToken: string }>(ENDPOINTS.auth.verifyResetOtp, body, { auth: false })
  return data
}

export async function resetPassword(body: ResetPasswordBody) {
  const { data } = await http.post<null>(ENDPOINTS.auth.resetPassword, body, { auth: false })
  return data
}
