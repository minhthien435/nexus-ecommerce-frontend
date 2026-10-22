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

// GET /auth/me và PATCH /users/profile trả số điện thoại tên `phone`; FE dùng `phoneNumber` (giống form đăng ký)
export function toUser(raw: User & { phone?: string | null }): User {
  const { phone, ...user } = raw
  return { ...user, phoneNumber: user.phoneNumber ?? phone ?? '', avatarUrl: user.avatarUrl ?? null }
}

export async function getMe() {
  const { data } = await http.get<User & { phone?: string | null }>(ENDPOINTS.auth.me)
  return toUser(data)
}

// Gọi một lần khi mở app: lấy lại access token từ cookie refresh rồi tải user. Trả về user hoặc null.
export async function restoreSession(): Promise<User | null> {
  try {
    await refresh()
    return await getMe()
  } catch (error) {
    // Cookie hết hạn / không còn: tắt cờ phiên để lần mở trang sau khỏi gọi refresh.
    // Lỗi mạng, BE tắt (5xx): giữ cờ, lần sau thử lại.
    if (error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403)) tokenStore.clear()
    return null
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
