import type { FieldError, ForgotPasswordBody, Gender, LoginBody, RegisterBody, ResetPasswordBody, VerifyOtpBody } from '@/types'

// Luật kiểm tra dữ liệu auth, lấy theo kế hoạch BMAD (STORY-S1-03) và SRS.
// Dùng chung cho form ở FE và cho mock API, để lỗi trả về giống nhau.
// Mỗi hàm trả về mảng lỗi dạng { field, rule, message } như envelope lỗi của API doc.

export const COMMON_EMAIL_DOMAINS = ['@gmail.com', '@outlook.com', '@yahoo.com', '@nexus.vn']

export const TYPO_TLDS = new Set([
  'con', 'cmo', 'cpm', 'vom', 'xom', 'ocm', 'comm', 'coom', 'kom',
  'vnn', 'vm',
  'nett', 'ne'
])

export const TYPO_DOMAINS: Record<string, string> = {
  'gmail.con': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmail.cmo': 'gmail.com',
  'gmail.coom': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outlock.com': 'outlook.com',
}

export function getEmailSuggestion(email: string | null | undefined): string | null {
  if (!email || typeof email !== 'string') return null
  const trimmed = email.trim()
  const atIndex = trimmed.indexOf('@')
  if (atIndex <= 0) return null

  const userPart = trimmed.slice(0, atIndex)
  const domainPart = trimmed.slice(atIndex + 1).toLowerCase()
  if (!domainPart) return null

  if (TYPO_DOMAINS[domainPart]) {
    return `${userPart}@${TYPO_DOMAINS[domainPart]}`
  }

  const lastDot = domainPart.lastIndexOf('.')
  if (lastDot > 0) {
    const mainDomain = domainPart.slice(0, lastDot)
    const tld = domainPart.slice(lastDot + 1)
    if (['con', 'cmo', 'cpm', 'vom', 'xom', 'ocm', 'comm', 'coom'].includes(tld)) {
      return `${userPart}@${mainDomain}.com`
    }
    if (['vnn', 'vm'].includes(tld)) {
      return `${userPart}@${mainDomain}.vn`
    }
    if (['nett', 'ne'].includes(tld)) {
      return `${userPart}@${mainDomain}.net`
    }
  }

  return null
}

export function getEmailDomainError(email: string | null | undefined, lang: 'en' | 'vi' = 'en'): string | null {
  if (!email || typeof email !== 'string') return null
  const trimmed = email.trim().toLowerCase()
  const parts = trimmed.split('@')
  if (parts.length !== 2) return null

  const [, domain] = parts
  if (!domain) return null

  if (TYPO_DOMAINS[domain]) {
    const suggested = TYPO_DOMAINS[domain]
    return lang === 'en'
      ? `Invalid domain "${domain}". Did you mean "${suggested}"?`
      : `Đuôi email "${domain}" không hợp lệ. Có phải bạn muốn nhập "${suggested}"?`
  }

  const lastDotIndex = domain.lastIndexOf('.')
  if (lastDotIndex === -1) {
    return lang === 'en'
      ? 'Email is missing a domain extension (like .com or .vn)'
      : 'Email thiếu phần mở rộng tên miền (ví dụ: .com hoặc .vn)'
  }

  const tld = domain.slice(lastDotIndex + 1)
  if (TYPO_TLDS.has(tld)) {
    return lang === 'en'
      ? `Invalid domain suffix ".${tld}". Did you mean ".com"?`
      : `Đuôi tên miền ".${tld}" không hợp lệ. Có phải bạn muốn nhập ".com"?`
  }

  if (!/^[a-z]{2,24}$/.test(tld)) {
    return lang === 'en'
      ? `Invalid domain extension ".${tld}".`
      : `Phần đuôi mở rộng ".${tld}" không hợp lệ.`
  }

  return null
}

export const PATTERNS = {
  email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}$/,
  // BR-01 §1.1: Tối thiểu 8 ký tự, bắt buộc chứa ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số và 1 ký tự đặc biệt (!@#$%^&*)
  password: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{8,}$/,
  // Số di động Việt Nam: 0 hoặc +84, đầu số 3/5/7/8/9, tổng 10 số
  phoneNumber: /^(0|\+84)(3|5|7|8|9)\d{8}$/,
  identityNumber: /^\d{12}$/,
  otp: /^\d{6}$/,
}

export const GENDERS: Gender[] = ['MALE', 'FEMALE', 'OTHER']

const rule = (field: string, ruleName: string, message: string): FieldError => ({ field, rule: ruleName, message })

function checkEmail(email: string | undefined, errors: FieldError[]) {
  const trimmed = email?.trim()
  if (!trimmed) {
    errors.push(rule('email', 'isNotEmpty', 'Please enter your email'))
    return
  }
  if (!PATTERNS.email.test(trimmed)) {
    errors.push(rule('email', 'isEmail', 'Invalid email format'))
    return
  }
  const domainError = getEmailDomainError(trimmed, 'en')
  if (domainError) {
    errors.push(rule('email', 'isEmailDomain', domainError))
  }
}

function checkPassword(field: string, value: string | undefined, errors: FieldError[]) {
  if (!value) errors.push(rule(field, 'isNotEmpty', 'Please enter your password'))
  else if (!PATTERNS.password.test(value))
    errors.push(rule(field, 'isStrongPassword', 'Password must be at least 8 characters, with uppercase, lowercase, numbers, and special characters (!@#$%^&*)'))
}

export function validateRegister(body: Partial<RegisterBody> = {}) {
  const errors: FieldError[] = []
  checkEmail(body.email, errors)
  checkPassword('password', body.password, errors)

  const fullName = body.fullName?.trim() ?? ''
  if (!fullName) errors.push(rule('fullName', 'isNotEmpty', 'Please enter your full name'))
  else if (fullName.length < 2 || fullName.length > 100)
    errors.push(rule('fullName', 'length', 'Full name must be between 2 and 100 characters'))

  if (!body.phoneNumber) errors.push(rule('phoneNumber', 'isNotEmpty', 'Please enter your phone number'))
  else if (!PATTERNS.phoneNumber.test(body.phoneNumber))
    errors.push(rule('phoneNumber', 'isPhoneNumber', 'Invalid phone number'))

  if (body.confirmPassword !== undefined && body.confirmPassword !== body.password)
    errors.push(rule('confirmPassword', 'match', 'Passwords do not match'))

  if (body.identityNumber && !PATTERNS.identityNumber.test(body.identityNumber))
    errors.push(rule('identityNumber', 'length', 'Identity number must be exactly 12 digits'))
  if (body.gender && !GENDERS.includes(body.gender))
    errors.push(rule('gender', 'isIn', 'Invalid gender'))
  if (body.dateOfBirth) {
    const dob = new Date(body.dateOfBirth)
    if (Number.isNaN(dob.getTime()) || dob >= new Date())
      errors.push(rule('dateOfBirth', 'isDate', 'Invalid date of birth'))
  }
  return errors
}

export function validateLogin(body: Partial<LoginBody> = {}) {
  const errors: FieldError[] = []
  checkEmail(body.email, errors)
  if (!body.password) errors.push(rule('password', 'isNotEmpty', 'Please enter your password'))
  return errors
}

export function validateForgotPassword(body: Partial<ForgotPasswordBody> = {}) {
  const errors: FieldError[] = []
  checkEmail(body.email, errors)
  return errors
}

export function validateVerifyOtp(body: Partial<VerifyOtpBody> = {}) {
  const errors: FieldError[] = []
  checkEmail(body.email, errors)
  if (!PATTERNS.otp.test(body.otp ?? '')) errors.push(rule('otp', 'length', 'OTP must be 6 digits'))
  return errors
}

export function validateResetPassword(body: Partial<ResetPasswordBody> = {}) {
  const errors: FieldError[] = []
  if (!body.resetToken) errors.push(rule('resetToken', 'isNotEmpty', 'Missing reset token'))
  checkPassword('newPassword', body.newPassword, errors)
  if (body.confirmPassword !== undefined && body.confirmPassword !== body.newPassword)
    errors.push(rule('confirmPassword', 'match', 'Passwords do not match'))
  return errors
}
