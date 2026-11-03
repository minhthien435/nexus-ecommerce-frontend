// Tải ảnh, bản mock: không có nơi lưu file nên trả lại chính ảnh dưới dạng data URL (chỉ sống tới khi tải lại trang).
// Chỉ chế độ mock nhận link data:image (xem utils/imageLink.ts); BE thật chỉ nhận link https.
import type { ImageFolder } from '@/constants/media'
import type { UploadedImage } from '../media.api'
import { mockDelay } from './store'

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

export async function uploadImage(file: File, folder: ImageFolder = 'products'): Promise<UploadedImage> {
  await mockDelay()
  return { url: await readAsDataUrl(file), key: `${folder}/mock-${Date.now()}-${file.name}`, size: file.size, mimetype: file.type }
}
