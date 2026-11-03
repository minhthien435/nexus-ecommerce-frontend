// Tải ảnh lên (góp ý mentor: kéo thả thay cho dán link). Giới hạn theo đề xuất gửi BE, BE chốt thì sửa ở đây.

/** Định dạng ảnh nhận: JPG, PNG, WebP */
export const IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

/** Tối đa 5 MB mỗi ảnh */
export const IMAGE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024

/** Dùng cho thuộc tính accept của ô chọn file */
export const IMAGE_UPLOAD_ACCEPT = IMAGE_UPLOAD_TYPES.join(',')
