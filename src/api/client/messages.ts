// Dịch thông báo của Backend (đang viết tiếng Việt) sang tiếng Anh cho khớp giao diện.
// Backend thêm câu mới thì bổ sung vào đây. Câu tiếng Việt chưa có trong bảng sẽ được thay bằng câu chung
// (xem toEnglish), không bao giờ hiện nguyên văn.

const EXACT: Record<string, string> = {
  'Dữ liệu không hợp lệ': 'Some information is not valid. Please check the form and try again.',
  'Email hoặc mật khẩu không chính xác': 'Invalid email or password.',
  'Email hoặc số điện thoại đã được đăng ký': 'This email or phone number is already registered.',
  'Email không hợp lệ': 'Please enter a valid email address.',
  'Email không đúng định dạng': 'Please enter a valid email address.',
  'Email không tồn tại trong hệ thống': 'No account found with this email.',
  'Email không được để trống': 'Please enter your email.',
  'Google credential không được để trống': 'Google sign-in failed. Please try again.',
  'Họ và tên không được để trống': 'Please enter your full name.',
  'Không thể gửi email xác minh. Vui lòng thử lại sau.': 'We could not send the verification email. Please try again later.',
  'Không tìm thấy Refresh Token': 'Please sign in to continue.',
  'Refresh Token không tồn tại': 'Your session has ended. Please sign in again.',
  'Refresh Token đã hết hạn': 'Your session has expired. Please sign in again.',
  'Phát hiện token bị đánh cắp. Vui lòng đăng nhập lại': 'Your session has ended. Please sign in again.',
  'Mã OTP không được để trống': 'Please enter the verification code.',
  'Mã OTP phải bao gồm đúng 6 chữ số': 'The verification code must be 6 digits.',
  'Mã OTP phải là chuỗi': 'The verification code must be 6 digits.',
  'Mã OTP đã hết hạn, vui lòng yêu cầu mã mới': 'The verification code has expired. Please request a new one.',
  'Mã xác minh OTP không chính xác': 'Incorrect verification code.',
  'Mã xác minh captcha không được để trống': 'Please confirm you are not a robot.',
  'Mã xác minh đã được gửi đến email.': 'A verification code has been sent to your email.',
  'Mật khẩu không được để trống': 'Please enter your password.',
  'Mật khẩu mới không được trùng với mật khẩu hiện tại': 'Your new password must be different from your current password.',
  'Mật khẩu mới phải là chuỗi': 'Please enter a new password.',
  'Mật khẩu phải chứa ít nhất 1 chữ hoa, 1 chữ thường, 1 số và 1 ký tự đặc biệt (!@#$%^&*)':
    'Password must contain uppercase, lowercase, a number and a special character (!@#$%^&*).',
  'Mật khẩu ít nhất 8 ký tự trở lên': 'Password must be at least 8 characters.',
  'Reset token không được để trống': 'Your reset session has expired. Please request a new code.',
  'Reset token phải là chuỗi': 'Your reset session has expired. Please request a new code.',
  'Số điện thoại phải bao gồm đúng 10 chữ số': 'Phone number must be exactly 10 digits.',
  'Tài khoản không tồn tại trong hệ thống': 'Account not found.',
  'Tài khoản người dùng không tồn tại': 'Account not found.',
  'Xác nhận mật khẩu phải là chuỗi': 'Please confirm your password.',
  'Đường dẫn đặt lại mật khẩu đã hết hạn hoặc không hợp lệ': 'Your reset session has expired. Please request a new code.',
}

// Câu có số thay đổi (ví dụ số phút còn lại)
const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [
    /^Tài khoản đang tạm khóa do nhập sai nhiều lần\. Vui lòng thử lại sau (\d+) phút/,
    (m) => `Your account is temporarily locked after too many failed attempts. Please try again in ${m[1]} minute(s).`,
  ],
]

// Có dấu tiếng Việt thì coi là câu tiếng Việt
const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i

/**
 * Trả về câu tiếng Anh tương ứng. Không phải tiếng Việt thì giữ nguyên.
 * Tiếng Việt chưa có trong bảng thì trả về `fallback` (câu chung theo loại lỗi).
 */
export function toEnglish(message: string, fallback: string): string {
  const text = message.trim()
  if (EXACT[text]) return EXACT[text]
  for (const [pattern, build] of PATTERNS) {
    const match = text.match(pattern)
    if (match) return build(match)
  }
  return VIETNAMESE.test(text) ? fallback : message
}
