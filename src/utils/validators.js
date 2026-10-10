// Luật kiểm tra dữ liệu auth, lấy theo kế hoạch BMAD (STORY-S1-03) và SRS.
// Dùng chung cho form ở FE và cho mock API, để lỗi trả về giống nhau.
// Mỗi hàm trả về mảng lỗi dạng { field, rule, message } như envelope lỗi của API doc.

export const PATTERNS = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  // BR-01 §1.1: Tối thiểu 8 ký tự, bắt buộc chứa ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số và 1 ký tự đặc biệt (!@#$%^&*)
  password: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{8,}$/,
  // Số di động Việt Nam: 0 hoặc +84, đầu số 3/5/7/8/9, tổng 10 số
  phoneNumber: /^(0|\+84)(3|5|7|8|9)\d{8}$/,
  identityNumber: /^\d{12}$/,
  otp: /^\d{6}$/,
}

export const GENDERS = ['MALE', 'FEMALE', 'OTHER']

const rule = (field, ruleName, message) => ({ field, rule: ruleName, message })

function checkEmail(email, errors) {
  if (!email?.trim()) errors.push(rule('email', 'isNotEmpty', 'Vui lòng nhập email'))
  else if (!PATTERNS.email.test(email.trim())) errors.push(rule('email', 'isEmail', 'Email không đúng định dạng'))
}

function checkPassword(field, value, errors) {
  if (!value) errors.push(rule(field, 'isNotEmpty', 'Vui lòng nhập mật khẩu'))
  else if (!PATTERNS.password.test(value))
    errors.push(rule(field, 'isStrongPassword', 'Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt (!@#$%^&*)'))
}

export function validateRegister(body = {}) {
  const errors = []
  checkEmail(body.email, errors)
  checkPassword('password', body.password, errors)

  const fullName = body.fullName?.trim() ?? ''
  if (!fullName) errors.push(rule('fullName', 'isNotEmpty', 'Vui lòng nhập họ tên'))
  else if (fullName.length < 2 || fullName.length > 100)
    errors.push(rule('fullName', 'length', 'Họ tên từ 2 đến 100 ký tự'))

  if (!body.phoneNumber) errors.push(rule('phoneNumber', 'isNotEmpty', 'Vui lòng nhập số điện thoại'))
  else if (!PATTERNS.phoneNumber.test(body.phoneNumber))
    errors.push(rule('phoneNumber', 'isPhoneNumber', 'Số điện thoại không hợp lệ'))

  if (body.confirmPassword !== undefined && body.confirmPassword !== body.password)
    errors.push(rule('confirmPassword', 'match', 'Mật khẩu xác nhận không khớp'))

  // Các field dưới đây có trong SRS / kế hoạch BMAD nhưng chưa có trong API doc,
  // nên chỉ kiểm tra khi được gửi lên. Chờ BE chốt rồi đổi thành bắt buộc nếu cần.
  if (body.identityNumber && !PATTERNS.identityNumber.test(body.identityNumber))
    errors.push(rule('identityNumber', 'length', 'CCCD phải gồm đúng 12 chữ số'))
  if (body.gender && !GENDERS.includes(body.gender))
    errors.push(rule('gender', 'isIn', 'Giới tính không hợp lệ'))
  if (body.dateOfBirth) {
    const dob = new Date(body.dateOfBirth)
    if (Number.isNaN(dob.getTime()) || dob >= new Date())
      errors.push(rule('dateOfBirth', 'isDate', 'Ngày sinh không hợp lệ'))
  }
  return errors
}

export function validateLogin(body = {}) {
  const errors = []
  checkEmail(body.email, errors)
  if (!body.password) errors.push(rule('password', 'isNotEmpty', 'Vui lòng nhập mật khẩu'))
  return errors
}

export function validateForgotPassword(body = {}) {
  const errors = []
  checkEmail(body.email, errors)
  return errors
}

export function validateVerifyOtp(body = {}) {
  const errors = []
  checkEmail(body.email, errors)
  if (!PATTERNS.otp.test(body.otp ?? '')) errors.push(rule('otp', 'length', 'Mã OTP gồm 6 chữ số'))
  return errors
}

export function validateResetPassword(body = {}) {
  const errors = []
  if (!body.resetToken) errors.push(rule('resetToken', 'isNotEmpty', 'Thiếu mã đặt lại mật khẩu'))
  checkPassword('newPassword', body.newPassword, errors)
  if (body.confirmPassword !== undefined && body.confirmPassword !== body.newPassword)
    errors.push(rule('confirmPassword', 'match', 'Mật khẩu xác nhận không khớp'))
  return errors
}
