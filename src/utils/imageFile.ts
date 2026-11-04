import { IMAGE_UPLOAD_MAX_BYTES, IMAGE_UPLOAD_TYPES } from '@/constants/media'
import { isApiError, isComingSoon } from '@/api/client/errors'

export const formatMb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Lỗi của 1 file ảnh trước khi tải lên (sai định dạng, quá nặng); null = gửi được. Luật giống MediaService của BE */
export function checkImageFile(file: File): string | null {
  if (!(IMAGE_UPLOAD_TYPES as readonly string[]).includes(file.type)) return `${file.name}: only JPG, PNG, WebP or GIF images.`
  if (file.size > IMAGE_UPLOAD_MAX_BYTES) return `${file.name} is ${formatMb(file.size)}. The limit is ${formatMb(IMAGE_UPLOAD_MAX_BYTES)}.`
  return null
}

/** BE chưa có route upload (404 / Coming soon): chỗ gọi nhắc dán link thay vì báo lỗi */
export const isUploadUnavailable = (error: unknown) => isComingSoon(error) || (isApiError(error) && error.statusCode === 404)
