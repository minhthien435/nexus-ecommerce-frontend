import i18n from '@/i18n'
import { IMAGE_UPLOAD_MAX_BYTES, IMAGE_UPLOAD_TYPES } from '@/constants/media'
import { isApiError, isComingSoon } from '@/api/client/errors'

export const formatMb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Lỗi của 1 file ảnh trước khi tải lên (sai định dạng, quá nặng); null = gửi được. Luật giống MediaService của BE */
export function checkImageFile(file: File): string | null {
  if (!(IMAGE_UPLOAD_TYPES as readonly string[]).includes(file.type)) return i18n.t('image.wrongType', { name: file.name })
  if (file.size > IMAGE_UPLOAD_MAX_BYTES) return i18n.t('image.tooBig', { name: file.name, size: formatMb(file.size), limit: formatMb(IMAGE_UPLOAD_MAX_BYTES) })
  return null
}

/** BE chưa có route upload (404 / Coming soon): chỗ gọi nhắc dán link thay vì báo lỗi */
export const isUploadUnavailable = (error: unknown) => isComingSoon(error) || (isApiError(error) && error.statusCode === 404)
