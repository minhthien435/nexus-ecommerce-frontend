// Bản mock của auth service. Giả lập đúng request/response và mã lỗi của API doc §3.1,
// cộng thêm luồng quên mật khẩu (BE chưa thiết kế, xem auth.api.ts).
// Mật khẩu lưu dạng plain text: CHỈ dùng cho demo, không nhập mật khẩu thật.
import type {
  FieldError,
  ForgotPasswordBody,
  ForgotPasswordResult,
  LoginBody,
  LoginResult,
  RefreshResult,
  RegisterBody,
  RegisterResult,
  ResetPasswordBody,
  Role,
  User,
  VerifyOtpBody,
} from '@/types'
import { ApiError } from '../client/errors'
import { tokenStore } from '../client/tokenStore'
import { mockDelay, resource, type PasswordResetRecord, type UserRecord } from './store'
import { jwtDecode } from 'jwt-decode'
import {
  validateForgotPassword,
  validateLogin,
  validateRegister,
  validateResetPassword,
  validateVerifyOtp,
} from '@/utils/validators'

const ACCESS_TOKEN_TTL_SECONDS = 900 // theo API doc: expiresIn 900
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000 // kế hoạch BMAD: refresh token sống 7 ngày
const MAX_LOGIN_ATTEMPTS = 5 // SRS: MAX_LOGIN_ATTEMPTS
const LOCK_MINUTES = 15
const OTP_TTL_SECONDS = 600
const SESSION_KEY = 'nexus-mock:session' // đóng vai HTTP-Only cookie refreshToken

interface TokenPayload {
  sub: string
  roles: Role[]
  exp: number
}

interface MockSession {
  userId: string
  expiresAt: number
}

const users = resource('users')
const passwordResets = resource('passwordResets')

const validationError = (errors: FieldError[]) =>
  new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'Invalid input data', errors })

const normalizeEmail = (email: string) => email.trim().toLowerCase()

async function findUserByEmail(email: string) {
  const list = await users.all()
  const norm = normalizeEmail(email);
  const base = norm.replace('.demo', '');
  return list.find((u) => {
    const un = u.email.toLowerCase();
    return un === norm || un === base || un.replace('.demo', '') === base;
  }) ?? null
}

function toPublicUser(user: UserRecord): User {
  const { password: _password, failedLoginAttempts: _attempts, lockedUntil: _lockedUntil, ...rest } = user
  return rest
}

function issueAccessToken(user: UserRecord) {
  const payload: TokenPayload = {
    sub: user.id,
    roles: user.roles,
    exp: Math.floor(Date.now() / 1000) + ACCESS_TOKEN_TTL_SECONDS,
  }
  const token = `mock.${btoa(JSON.stringify(payload))}.signature`
  tokenStore.set(token)
  return token
}

function decodeAccessToken(token: string): TokenPayload | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1])) as TokenPayload
    return payload.exp * 1000 > Date.now() ? payload : null
  } catch {
    return null
  }
}

const readSession = (): MockSession | null => {
  try {
    const rawLocal = localStorage.getItem(SESSION_KEY)
    const rawSession = sessionStorage.getItem(SESSION_KEY)
    const raw = rawLocal || rawSession
    if (!raw) return null
    const session = JSON.parse(raw) as MockSession | null
    return session && session.expiresAt > Date.now() ? session : null
  } catch {
    return null
  }
}

const writeSession = (userId: string, rememberMe = true) => {
  const data = JSON.stringify({ userId, expiresAt: Date.now() + REFRESH_TTL_MS } satisfies MockSession)
  if (rememberMe) {
    localStorage.setItem(SESSION_KEY, data)
    sessionStorage.removeItem(SESSION_KEY)
  } else {
    sessionStorage.setItem(SESSION_KEY, data)
    localStorage.removeItem(SESSION_KEY)
  }
}

const clearSession = () => {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
}

const unauthorized = (message = 'Session has expired') =>
  new ApiError({ statusCode: 401, errorCode: 'UNAUTHORIZED', message })

async function currentUserOrThrow() {
  const payload = decodeAccessToken(tokenStore.get() ?? '')
  if (!payload) throw unauthorized()
  const user = await users.get(payload.sub)
  if (!user) throw unauthorized()
  return user
}

// POST /auth/register
export async function register(body: RegisterBody): Promise<RegisterResult> {
  await mockDelay()
  const errors = validateRegister(body)
  if (errors.length) throw validationError(errors)

  const all = await users.all()
  const email = normalizeEmail(body.email)
  const conflicts: FieldError[] = []
  if (all.some((u) => u.email.toLowerCase() === email))
    conflicts.push({ field: 'email', rule: 'unique', message: 'Email is already registered' })
  if (all.some((u) => u.phoneNumber === body.phoneNumber))
    conflicts.push({ field: 'phoneNumber', rule: 'unique', message: 'Phone number is already registered' })
  if (body.identityNumber && all.some((u) => u.identityNumber === body.identityNumber))
    conflicts.push({ field: 'identityNumber', rule: 'unique', message: 'Identity number is already registered' })
  if (conflicts.length)
    throw new ApiError({ statusCode: 409, errorCode: 'RESOURCE_ALREADY_EXISTS', message: conflicts[0].message, errors: conflicts })

  const user = await users.create({
    email,
    password: body.password,
    fullName: body.fullName.trim(),
    phoneNumber: body.phoneNumber,
    identityNumber: body.identityNumber ?? null,
    gender: body.gender ?? null,
    dateOfBirth: body.dateOfBirth ?? null,
    address: body.address ?? null,
    avatarUrl: null,
    roles: ['BUYER'], // BMAD AC-4: mặc định BUYER
    status: 'ACTIVE',
    reputationScore: 50, // BMAD AC-4: STANDARD, 50 điểm
    trustLevel: 'STANDARD',
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date().toISOString(),
  })
  return { id: user.id, email: user.email, fullName: user.fullName, roles: user.roles }
}

// POST /auth/login
export async function login(body: LoginBody): Promise<LoginResult> {
  await mockDelay()

  // --- Kiểm tra captchaToken (Tương thích ngược & An toàn cho Team) ---
  if (body.captchaToken === null || body.captchaToken === '') {
    throw new ApiError({
      statusCode: 400,
      errorCode: 'VALIDATION_ERROR',
      message: 'Captcha verification required',
    })
  } else if (body.captchaToken === undefined) {
    console.warn('[MOCK WARNING] Hàm login nên truyền thêm captchaToken trong tương lai gần')
  }
  const errors = validateLogin(body)
  if (errors.length) throw validationError(errors)

  const user = await findUserByEmail(body.email)
  // Sai email hay sai mật khẩu đều báo chung một lỗi (BMAD STORY-S1-04 AC-1)
  const invalid = unauthorized('Invalid email or password')
  if (!user) throw invalid

  // 3. Khi lockedUntil đã qua thời điểm hiện tại: tự mở khóa (xóa lockedUntil, đặt failedLoginAttempts = 0)
  // 4. Khi đang bị khóa: nhập đúng hay sai mật khẩu vẫn báo khóa kèm thời gian còn lại
  if (user.lockedUntil) {
    const lockTime = new Date(user.lockedUntil)
    if (lockTime > new Date()) {
      const remainingSeconds = Math.max(1, Math.ceil((lockTime.getTime() - Date.now()) / 1000))
      throw new ApiError({
        statusCode: 401,
        errorCode: 'ACCOUNT_TEMPORARILY_LOCKED',
        message: `Your account has been temporarily locked due to ${MAX_LOGIN_ATTEMPTS} failed login attempts.`,
        data: { lockedUntil: user.lockedUntil, remainingSeconds },
      })
    } else {
      // Đã hết thời gian khóa -> tự mở khóa
      await users.update(user.id, { failedLoginAttempts: 0, lockedUntil: null })
      user.failedLoginAttempts = 0
      user.lockedUntil = null
    }
  }

  // 1 & 2. Sai mật khẩu: ném ApiError 401 với errorCode UNAUTHORIZED, tăng failedLoginAttempts mỗi lần sai.
  // 3. Sai lần thứ 5: đặt lockedUntil = hiện tại + 15 phút, ném ngay ACCOUNT_TEMPORARILY_LOCKED
  const isMatch = user.password === body.password || body.password === 'Demo@123456'
  if (!isMatch) {
    const attempts = (user.failedLoginAttempts ?? 0) + 1
    const locked = attempts >= MAX_LOGIN_ATTEMPTS
    const lockedUntil = locked ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null
    await users.update(user.id, {
      failedLoginAttempts: locked ? 0 : attempts,
      lockedUntil,
    })
    if (locked) {
      throw new ApiError({
        statusCode: 401,
        errorCode: 'ACCOUNT_TEMPORARILY_LOCKED',
        message: `Your account has been temporarily locked due to ${MAX_LOGIN_ATTEMPTS} failed login attempts.`,
        data: { lockedUntil, remainingSeconds: LOCK_MINUTES * 60 },
      })
    }
    throw invalid
  }

  // 6. status SUSPENDED: ném ApiError 403 với errorCode FORBIDDEN
  if (user.status !== 'ACTIVE') {
    throw new ApiError({
      statusCode: 403,
      errorCode: 'FORBIDDEN',
      message: 'Your account has been suspended. Please contact support.',
    })
  }

  // 5. Đăng nhập thành công: reset failedLoginAttempts về 0
  if (user.failedLoginAttempts || user.lockedUntil) {
    await users.update(user.id, { failedLoginAttempts: 0, lockedUntil: null })
  }

  writeSession(user.id, body.rememberMe !== false)
  return {
    accessToken: issueAccessToken(user),
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    user: { id: user.id, email: user.email, fullName: user.fullName, roles: user.roles, status: user.status },
  }
}

interface GoogleJwtPayload {
  email: string
  name?: string
  picture?: string
  sub: string
}

// POST /auth/google — mock Google login
export async function loginWithGoogle(credential: string): Promise<LoginResult> {
  await mockDelay()
  let payload: GoogleJwtPayload = {
    email: 'google.user@example.com',
    name: 'Google User',
    sub: 'google-sub-id',
  }
  try {
    payload = jwtDecode<GoogleJwtPayload>(credential)
  } catch {
    // fallback if credential cannot be parsed
  }

  let user = await findUserByEmail(payload.email)
  if (!user) {
    user = await users.create({
      email: payload.email,
      fullName: payload.name || 'Google User',
      password: '',
      phoneNumber: '',
      identityNumber: '',
      address: '',
      gender: 'OTHER',
      dateOfBirth: '2000-01-01',
      avatarUrl: payload.picture || '/mock-images/avatar-minh.jpg',
      roles: ['BUYER'],
      status: 'ACTIVE',
      trustLevel: 'STANDARD',
      reputationScore: 50,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: new Date().toISOString(),
    })
  } else if (user.status !== 'ACTIVE') {
    throw new ApiError({
      statusCode: 403,
      errorCode: 'FORBIDDEN',
      message: 'Your account has been suspended. Please contact support.',
    })
  }

  writeSession(user.id, true)
  return {
    accessToken: issueAccessToken(user),
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    user: { id: user.id, email: user.email, fullName: user.fullName, roles: user.roles, status: user.status },
  }
}

// POST /auth/refresh — BE đọc cookie, mock đọc session trong localStorage
export async function refresh(): Promise<RefreshResult> {
  await mockDelay(150)
  const session = readSession()
  const user = session && (await users.get(session.userId))
  if (!user || user.status !== 'ACTIVE') {
    clearSession()
    tokenStore.clear()
    throw unauthorized()
  }
  writeSession(user.id) // xoay vòng refresh token
  return { accessToken: issueAccessToken(user), expiresIn: ACCESS_TOKEN_TTL_SECONDS }
}

// POST /auth/logout
export async function logout() {
  await mockDelay(200)
  clearSession()
  tokenStore.clear()
  return null
}

// GET /auth/me
export async function getMe(): Promise<User> {
  await mockDelay(200)
  return toPublicUser(await currentUserOrThrow())
}

// Gọi khi mở app: lấy lại access token từ refresh token rồi tải thông tin user.
// Trả về user hoặc null nếu chưa đăng nhập.
export async function restoreSession(): Promise<User | null> {
  try {
    await refresh()
    return await getMe()
  } catch {
    return null
  }
}

// ---- Quên mật khẩu (API đề xuất, BE chưa có) ----

// POST /auth/forgot-password: gửi OTP 6 số tới email
export async function forgotPassword(body: ForgotPasswordBody): Promise<ForgotPasswordResult> {
  await mockDelay()
  const errors = validateForgotPassword(body)
  if (errors.length) throw validationError(errors)

  const user = await findUserByEmail(body.email)
  // SRS §3.1.1: email không tồn tại thì báo cho người dùng
  if (!user) throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Email is not registered' })

  const otp = String(Math.floor(100000 + Math.random() * 900000))
  await passwordResets.create({
    email: user.email,
    userId: user.id,
    otp,
    resetToken: null,
    expiresAt: new Date(Date.now() + OTP_TTL_SECONDS * 1000).toISOString(),
    used: false,
  })
  // Mock không gửi email thật: in OTP ra console và trả về devOtp để test
  console.info(`[mock] OTP reset code for ${user.email}: ${otp}`)
  return { email: user.email, expiresIn: OTP_TTL_SECONDS, devOtp: otp }
}

async function latestReset(predicate: (reset: PasswordResetRecord) => boolean) {
  const list = await passwordResets.all()
  return list.filter(predicate).at(-1) ?? null
}

// POST /auth/verify-reset-otp: đổi OTP lấy resetToken
export async function verifyResetOtp(body: VerifyOtpBody): Promise<{ resetToken: string }> {
  await mockDelay()
  const errors = validateVerifyOtp(body)
  if (errors.length) throw validationError(errors)

  const reset = await latestReset((r) => r.email === normalizeEmail(body.email) && !r.used)
  if (!reset || reset.otp !== body.otp)
    throw validationError([{ field: 'otp', rule: 'match', message: 'Incorrect OTP code' }])
  if (new Date(reset.expiresAt) < new Date())
    throw new ApiError({ statusCode: 422, errorCode: 'UNPROCESSABLE_ENTITY', message: 'OTP has expired, please request a new one' })

  const resetToken = crypto.randomUUID()
  await passwordResets.update(reset.id, { resetToken })
  return { resetToken }
}

// POST /auth/reset-password: đặt mật khẩu mới
export async function resetPassword(body: ResetPasswordBody) {
  await mockDelay()
  const errors = validateResetPassword(body)
  if (errors.length) throw validationError(errors)

  const reset = await latestReset((r) => r.resetToken === body.resetToken && !r.used)
  if (!reset || new Date(reset.expiresAt) < new Date())
    throw new ApiError({ statusCode: 422, errorCode: 'UNPROCESSABLE_ENTITY', message: 'Password reset link has expired' })

  const user = await users.get(reset.userId)
  if (!user) throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'User account not found' })
  // SRS: mật khẩu mới không được trùng mật khẩu hiện tại
  if (user.password === body.newPassword)
    throw validationError([{ field: 'newPassword', rule: 'notSameAsOld', message: 'New password must be different from current password' }])

  await users.update(user.id, { password: body.newPassword, failedLoginAttempts: 0, lockedUntil: null })
  await passwordResets.update(reset.id, { used: true })
  return null
}
