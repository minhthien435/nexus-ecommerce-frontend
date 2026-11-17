import { describe, expect, it } from 'vitest'
import {
  getEmailDomainError,
  getEmailSuggestion,
  validateForgotPassword,
  validateLogin,
  validateRegister,
  validateResetPassword,
  validateVerifyOtp,
} from './validators'

const fields = (errors: { field: string }[]) => errors.map((e) => e.field)

describe('getEmailSuggestion', () => {
  it('sửa tên miền gõ nhầm quen thuộc', () => {
    expect(getEmailSuggestion('an@gmail.con')).toBe('an@gmail.com')
    expect(getEmailSuggestion(' an@GMIAL.com ')).toBe('an@gmail.com')
  })

  it('sửa đuôi gõ nhầm của tên miền bất kỳ', () => {
    expect(getEmailSuggestion('an@company.cmo')).toBe('an@company.com')
    expect(getEmailSuggestion('an@company.vnn')).toBe('an@company.vn')
    expect(getEmailSuggestion('an@company.nett')).toBe('an@company.net')
  })

  it('email đúng hoặc chưa đủ để đoán thì không gợi ý', () => {
    expect(getEmailSuggestion('an@gmail.com')).toBeNull()
    expect(getEmailSuggestion('an')).toBeNull()
    expect(getEmailSuggestion('@gmail.com')).toBeNull()
    expect(getEmailSuggestion('an@')).toBeNull()
    expect(getEmailSuggestion(null)).toBeNull()
  })
})

describe('getEmailDomainError', () => {
  it('tên miền gõ nhầm: báo và gợi ý (tiếng Anh / tiếng Việt)', () => {
    expect(getEmailDomainError('an@gmail.con')).toBe('Invalid domain "gmail.con". Did you mean "gmail.com"?')
    expect(getEmailDomainError('an@gmail.con', 'vi')).toContain('Có phải bạn muốn nhập "gmail.com"?')
  })

  it('thiếu phần đuôi', () => {
    expect(getEmailDomainError('an@localhost')).toContain('missing a domain extension')
    expect(getEmailDomainError('an@localhost', 'vi')).toContain('thiếu phần mở rộng')
  })

  it('đuôi gõ nhầm', () => {
    expect(getEmailDomainError('an@company.con')).toBe('Invalid domain suffix ".con". Did you mean ".com"?')
    expect(getEmailDomainError('an@company.con', 'vi')).toContain('".con" không hợp lệ')
  })

  it('đuôi có ký tự lạ', () => {
    expect(getEmailDomainError('an@company.c0m')).toBe('Invalid domain extension ".c0m".')
    expect(getEmailDomainError('an@company.c0m', 'vi')).toContain('".c0m" không hợp lệ')
  })

  it('email hợp lệ hoặc không đúng dạng a@b thì không báo', () => {
    expect(getEmailDomainError('an@nexus.vn')).toBeNull()
    expect(getEmailDomainError('a@b@c.com')).toBeNull()
    expect(getEmailDomainError('an@')).toBeNull()
    expect(getEmailDomainError(undefined)).toBeNull()
  })
})

describe('validateRegister', () => {
  const valid = {
    email: 'an@gmail.com',
    password: 'Secret@123',
    confirmPassword: 'Secret@123',
    fullName: 'Nguyễn Văn An',
    phoneNumber: '0912345678',
  }

  it('đủ và đúng thì không lỗi', () => {
    expect(validateRegister(valid)).toEqual([])
  })

  it('bỏ trống thì báo các ô bắt buộc', () => {
    expect(fields(validateRegister())).toEqual(['email', 'password', 'fullName', 'phoneNumber'])
  })

  it('mật khẩu yếu, mật khẩu nhập lại không khớp', () => {
    const errors = validateRegister({ ...valid, password: 'secret12', confirmPassword: 'other' })
    expect(errors.map((e) => e.rule)).toEqual(['isStrongPassword', 'match'])
  })

  it('email sai dạng, tên quá ngắn, số điện thoại sai', () => {
    const errors = validateRegister({ ...valid, email: 'not-an-email', fullName: 'A', phoneNumber: '0123' })
    expect(errors.map((e) => e.rule)).toEqual(['isEmail', 'length', 'isPhoneNumber'])
  })

  it('email đúng dạng nhưng tên miền gõ nhầm', () => {
    expect(validateRegister({ ...valid, email: 'an@gmail.con' })[0].rule).toBe('isEmailDomain')
  })

  it('CCCD, giới tính, ngày sinh không hợp lệ', () => {
    const errors = validateRegister({ ...valid, identityNumber: '123', gender: 'X' as never, dateOfBirth: '2999-01-01' })
    expect(fields(errors)).toEqual(['identityNumber', 'gender', 'dateOfBirth'])
  })

  it('ngày sinh sai định dạng', () => {
    expect(fields(validateRegister({ ...valid, dateOfBirth: 'abc' }))).toEqual(['dateOfBirth'])
  })
})

describe('các form auth khác', () => {
  it('đăng nhập cần email và mật khẩu', () => {
    expect(fields(validateLogin({ email: 'an@gmail.com' }))).toEqual(['password'])
    expect(validateLogin({ email: 'an@gmail.com', password: 'x' })).toEqual([])
  })

  it('quên mật khẩu chỉ cần email', () => {
    expect(fields(validateForgotPassword({}))).toEqual(['email'])
  })

  it('OTP phải đúng 6 chữ số', () => {
    expect(fields(validateVerifyOtp({ email: 'an@gmail.com', otp: '12' }))).toEqual(['otp'])
    expect(validateVerifyOtp({ email: 'an@gmail.com', otp: '123456' })).toEqual([])
  })

  it('đặt lại mật khẩu cần token, mật khẩu mạnh và nhập lại khớp', () => {
    expect(fields(validateResetPassword({ confirmPassword: 'x' }))).toEqual(['resetToken', 'newPassword', 'confirmPassword'])
    expect(validateResetPassword({ resetToken: 't', newPassword: 'Secret@123', confirmPassword: 'Secret@123' })).toEqual([])
  })
})
