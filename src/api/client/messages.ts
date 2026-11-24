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
  'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ bộ phận hỗ trợ':
    'Your account has been locked. Please contact support for assistance.',
  'Tài khoản này đã bị xóa hoặc không còn tồn tại trên hệ thống':
    'This account has been deleted or does not exist.',
  'Xác nhận mật khẩu phải là chuỗi': 'Please confirm your password.',
  'Đường dẫn đặt lại mật khẩu đã hết hạn hoặc không hợp lệ': 'Your reset session has expired. Please request a new code.',

  // Danh mục (NEX-201, catalog/services/category.service.ts + dtos)
  'Danh mục cha không thể là chính nó': 'A category cannot be its own parent.',
  'Danh mục cha không tồn tại': 'The parent category no longer exists.',
  'Danh mục chỉ được phân cấp tối đa 3 cấp': 'Categories can only be 3 levels deep.',
  'Không thể chọn danh mục con/cháu làm danh mục cha': 'A category cannot be moved under one of its own sub-categories.',
  'Không thể di chuyển danh mục vì sẽ làm cây con vượt quá 3 cấp': 'Moving this category would make the tree deeper than 3 levels.',
  'Mã danh mục cha (parentId) phải là UUID hợp lệ': 'Please choose a valid parent category.',
  'Slug danh mục phải là chuỗi': 'Please enter a valid slug.',
  'Thứ tự sắp xếp phải là số nguyên': 'Sort order must be a whole number.',
  'Thứ tự sắp xếp phải lớn hơn hoặc bằng 0': 'Sort order must be 0 or more.',
  'Trạng thái hoạt động phải là boolean': 'Please choose whether the category is active.',
  'Tên danh mục không được để trống': 'Please enter a category name.',
  'Tên danh mục phải là chuỗi': 'Please enter a category name.',
  // Shop của seller (BE 9a819c8, seller-shop.service.ts)
  'Tài khoản đã đăng ký cửa hàng': 'This account already has a shop.',
  'Tên cửa hàng đã được sử dụng': 'This shop name is already taken. Please choose another one.',
  'Slug cửa hàng đã được sử dụng': 'This shop link is already taken. Please choose another one.',
  'Không tìm thấy cửa hàng': 'Shop not found.',
  'Không tìm thấy tài khoản': 'Account not found.',
  'Payload cập nhật cửa hàng không được để trống': 'There is nothing to save.',
  'Chỉ tài khoản đang hoạt động mới có thể đăng ký cửa hàng': 'Only active accounts can open a shop.',
  // Tải ảnh (BE 983e5e4, media.service.ts / media.controller.ts)
  'Vui lòng cung cấp file hình ảnh': 'Please choose an image file.',
  'Vui lòng chọn file hình ảnh (field: file)': 'Please choose an image file.',
  'Kích thước file không được vượt quá 5MB': 'The image is larger than 5 MB.',
  'Định dạng ảnh không hợp lệ. Chỉ chấp nhận JPG, PNG, WEBP, GIF': 'Only JPG, PNG, WebP or GIF images can be uploaded.',
  'Không thể tải ảnh lên kho lưu trữ đám mây': 'We could not save the image. Please try again.',
  'Dịch vụ lưu trữ chưa được cấu hình đầy đủ': 'Image upload is not available right now. Paste an image link instead.',
  // Đơn của shop (BE ef5ae53, order.service.ts)
  'Không tìm thấy đơn hàng yêu cầu': 'This order could not be found.',
  'Không tìm thấy đơn hàng hoặc bạn không có quyền xử lý đơn này': 'This order could not be found in your shop.',
  // Đấu giá (BE 2b2e3cb, 51ed6a3, auction.service.ts)
  'Không thể đấu giá sản phẩm của chính mình': 'You cannot bid on your own auction.',
  'Giá đặt thấp hơn mức tối thiểu': 'Your bid is too low.',
  'Phiên đấu giá không trong thời gian hoạt động': 'This auction is not currently active.',
  'Không tìm thấy phiên đấu giá': 'Auction not found.',
  'Thời gian kết thúc phải sau thời gian bắt đầu và ở tương lai': 'End time must be after start time and in the future.',
  'Giá bảo lưu không được thấp hơn giá khởi điểm': 'The reserve price cannot be lower than the starting price.',
  'SKU không tồn tại hoặc không hoạt động': 'The selected product variant does not exist or is inactive.',
  'Bạn không sở hữu sản phẩm đủ điều kiện đấu giá này': 'You do not own this auction-eligible product.',
  'Biến thể SKU này đã có phiên đấu giá đang mở hoặc sắp diễn ra': 'This variant already has an active or scheduled auction.',
  'Không thể hủy phiên đấu giá đã kết thúc hoặc đã hủy': 'Cannot cancel an auction that has already ended or been cancelled.',
  'Không thể hủy phiên đấu giá đã có người đặt giá': 'Cannot cancel an auction that already has bids.',
  'Phiên đấu giá đã được quyết toán hoặc đã hủy trước đó': 'This auction has already been settled or cancelled.',
  'Bạn đã là người trả giá cao nhất hiện tại': 'You are already the highest bidder for this auction.',
  'Điểm uy tín của bạn quá thấp để tham gia đấu giá': 'Your reputation score is too low to participate in this auction.',
  'Phiên đấu giá chưa bắt đầu hoặc đã kết thúc': 'This auction is not currently active.',
}

// Câu có số thay đổi (ví dụ số phút còn lại)
const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [
    /^Tài khoản đang tạm khóa do nhập sai nhiều lần\. Vui lòng thử lại sau (\d+) phút/,
    (m) => `Your account is temporarily locked after too many failed attempts. Please try again in ${m[1]} minute(s).`,
  ],
  [/^Không thể xóa danh mục đang chứa (\d+) sản phẩm/, (m) => `This category still has ${m[1]} product(s). Move or remove them first.`],
  [/^Không thể xóa danh mục đang có (\d+) danh mục con/, (m) => `This category still has ${m[1]} sub-categor${m[1] === '1' ? 'y' : 'ies'}. Delete them first.`],
  [/^Slug "(.+)" đã được sử dụng/, (m) => `The slug "${m[1]}" is already used by another category.`],
  [/^Không tìm thấy danh mục/, () => 'This category no longer exists. Please reload the page.'],
  [/^Chỉ có thể xác nhận đơn hàng đang ở trạng thái PAID/, () => 'Only paid orders can be confirmed. Reload to see the latest status.'],
  [/^Chỉ có thể giao đơn hàng đang ở trạng thái PROCESSING/, () => 'Only confirmed orders can be shipped. Reload to see the latest status.'],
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

// Giao diện tiếng Việt: câu BE đã có trong bảng thì hiện luôn, trừ các câu còn chữ kỹ thuật (token, chuỗi, UUID...)
const VI_REWRITE: Record<string, string> = {
  'Google credential không được để trống': 'Đăng nhập Google chưa thành công. Vui lòng thử lại.',
  'Không tìm thấy Refresh Token': 'Vui lòng đăng nhập để tiếp tục.',
  'Refresh Token không tồn tại': 'Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại.',
  'Refresh Token đã hết hạn': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Phát hiện token bị đánh cắp. Vui lòng đăng nhập lại': 'Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại.',
  'Mã OTP phải là chuỗi': 'Mã xác minh phải gồm 6 chữ số.',
  'Mã xác minh captcha không được để trống': 'Vui lòng xác nhận bạn không phải robot.',
  'Mật khẩu mới phải là chuỗi': 'Vui lòng nhập mật khẩu mới.',
  'Reset token không được để trống': 'Phiên đặt lại mật khẩu đã hết hạn. Vui lòng yêu cầu mã mới.',
  'Reset token phải là chuỗi': 'Phiên đặt lại mật khẩu đã hết hạn. Vui lòng yêu cầu mã mới.',
  'Xác nhận mật khẩu phải là chuỗi': 'Vui lòng nhập lại mật khẩu.',
  'Mã danh mục cha (parentId) phải là UUID hợp lệ': 'Vui lòng chọn danh mục cha hợp lệ.',
  'Slug danh mục phải là chuỗi': 'Vui lòng nhập slug hợp lệ.',
  'Trạng thái hoạt động phải là boolean': 'Vui lòng chọn danh mục có hoạt động hay không.',
  'Tên danh mục phải là chuỗi': 'Vui lòng nhập tên danh mục.',
  'Payload cập nhật cửa hàng không được để trống': 'Chưa có thay đổi nào để lưu.',
  'Vui lòng chọn file hình ảnh (field: file)': 'Vui lòng chọn một file ảnh.',
  'Dịch vụ lưu trữ chưa được cấu hình đầy đủ': 'Hiện chưa tải ảnh lên được. Hãy dán link ảnh thay thế.',
}

const VI_PATTERN_REWRITE: [RegExp, string][] = [
  [/^Chỉ có thể xác nhận đơn hàng đang ở trạng thái PAID/, 'Chỉ xác nhận được đơn đã thanh toán. Tải lại trang để xem trạng thái mới nhất.'],
  [/^Chỉ có thể giao đơn hàng đang ở trạng thái PROCESSING/, 'Chỉ giao được đơn đã xác nhận. Tải lại trang để xem trạng thái mới nhất.'],
  [/^Không tìm thấy danh mục/, 'Danh mục này không còn tồn tại. Vui lòng tải lại trang.'],
]

/**
 * Bản tiếng Việt của toEnglish: câu BE có trong bảng (đã biết là an toàn) thì giữ hoặc viết lại cho dễ hiểu;
 * câu tiếng Việt lạ thì trả về `fallback`. Câu không phải tiếng Việt giữ nguyên như toEnglish.
 */
export function toVietnamese(message: string, fallback: string): string {
  const text = message.trim()
  if (VI_REWRITE[text]) return VI_REWRITE[text]
  for (const [pattern, rewrite] of VI_PATTERN_REWRITE) if (pattern.test(text)) return rewrite
  if (EXACT[text] || PATTERNS.some(([pattern]) => pattern.test(text))) return text
  return VIETNAMESE.test(text) ? fallback : message
}

/** Câu BE theo ngôn ngữ giao diện hiện tại */
export const localizeServerMessage = (message: string, fallback: string, language: string) =>
  language === 'vi' ? toVietnamese(message, fallback) : toEnglish(message, fallback)
