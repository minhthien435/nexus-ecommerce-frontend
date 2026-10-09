// Auth gọi BE thật theo API doc §3.1
import { http } from './client/http'
import { tokenStore } from './client/tokenStore'
import { ENDPOINTS } from './endpoints'

export async function register(body) {
  const { data } = await http.post(ENDPOINTS.auth.register, body, { auth: false })
  return data
}

export async function login(body) {
  const { data } = await http.post(ENDPOINTS.auth.login, body, { auth: false })
  tokenStore.set(data.accessToken)
  return data
}

export async function refresh() {
  const { data } = await http.post(ENDPOINTS.auth.refresh, undefined, { auth: false })
  tokenStore.set(data.accessToken)
  return data
}

export async function logout() {
  try {
    await http.post(ENDPOINTS.auth.logout)
  } finally {
    tokenStore.clear()
  }
  return null
}

export async function getMe() {
  const { data } = await http.get(ENDPOINTS.auth.me)
  return data
}

// Gọi một lần khi mở app: lấy lại access token từ cookie refresh rồi tải user. Trả về user hoặc null.
export async function restoreSession() {
  try {
    await refresh()
    return await getMe()
  } catch {
    return null
  }
}

export async function forgotPassword(body) {
  const { data } = await http.post(ENDPOINTS.auth.forgotPassword, body, { auth: false })
  return data
}

export async function verifyResetOtp(body) {
  const { data } = await http.post(ENDPOINTS.auth.verifyResetOtp, body, { auth: false })
  return data
}

export async function resetPassword(body) {
  const { data } = await http.post(ENDPOINTS.auth.resetPassword, body, { auth: false })
  return data
}
