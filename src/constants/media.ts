// Tải ảnh lên (góp ý mentor: kéo thả thay cho dán link). Giới hạn đúng MediaService của BE (ALLOWED_IMAGE_MIME_TYPES,
// MAX_IMAGE_FILE_SIZE).

/** Định dạng ảnh nhận: JPG, PNG, WebP, GIF */
export const IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const

/** Tối đa 5 MB mỗi ảnh */
export const IMAGE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024

/** Thư mục lưu trên Supabase Storage (trường "folder" của BE, mặc định products) */
export type ImageFolder = 'products' | 'shops' | 'avatars' | 'chat' | 'ai'

/** Dùng cho thuộc tính accept của ô chọn file */
export const IMAGE_UPLOAD_ACCEPT = IMAGE_UPLOAD_TYPES.join(',')
