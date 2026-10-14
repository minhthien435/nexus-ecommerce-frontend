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
import { http } from './client/http'
import { tokenStore } from './client/tokenStore'
import { ENDPOINTS } from './endpoints'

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
  const { data } = await http.post<RegisterResult>(ENDPOINTS.auth.register, payload, { auth: false })
  return data
}

export async function login(body: LoginBody) {
  const { data } = await http.post<LoginResult>(ENDPOINTS.auth.login, body, { auth: false })
  tokenStore.set(data.accessToken)
  return data
}

export async function loginWithGoogle(credential: string) {
  const { data } = await http.post<LoginResult>(ENDPOINTS.auth.googleLogin, { credential }, { auth: false })
  tokenStore.set(data.accessToken)
  return data
}

export async function refresh() {
  const { data } = await http.post<RefreshResult>(ENDPOINTS.auth.refresh, undefined, { auth: false })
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

export async function getMe() {
  const { data } = await http.get<User>(ENDPOINTS.auth.me)
  return data
}

// Gọi một lần khi mở app: lấy lại access token từ cookie refresh rồi tải user. Trả về user hoặc null.
export async function restoreSession(): Promise<User | null> {
  try {
    await refresh()
    return await getMe()
  } catch {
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
