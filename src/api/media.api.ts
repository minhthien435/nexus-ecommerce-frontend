// Tải ảnh lên BE (kéo thả ảnh sản phẩm, logo, bìa shop): MediaController của BE (main 983e5e4).
// POST /media/upload, multipart trường "file" (+ "folder"), lưu Supabase Storage, trả link công khai.
// BE đang khai báo @Controller('media') (thiếu api/v1) nên FE chưa gọi tới; đã báo BE sửa. Chưa gọi được thì ô kéo thả
// báo "chưa hỗ trợ, dán link". Không dùng dữ liệu mẫu khi chạy real: link mẫu không lưu được lên BE.
import type { ImageFolder } from '@/constants/media'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

/** UploadedMediaDto của BE */
export interface UploadedImage {
  /** Link công khai trên Supabase Storage, gửi vào images[].url / logoUrl / bannerUrl */
  url: string
  /** Đường dẫn file trong bucket */
  key: string
  size: number
  mimetype: string
}

export async function uploadImage(file: File, folder: ImageFolder = 'products'): Promise<UploadedImage> {
  const form = new FormData()
  form.append('file', file)
  form.append('folder', folder)
  const { data } = await http.post<UploadedImage>(ENDPOINTS.media.upload, form)
  return data
}

/** File 3D cho trang đấu giá: chỉ .glb (glTF Binary), tối đa 15MB. BE lưu vào folder models-3d */
export const MAX_MODEL_3D_BYTES = 15 * 1024 * 1024

// POST /media/upload-3d, multipart trường "file" (BE 51ed6a3). Trả cùng dạng với ảnh
export async function uploadModel3d(file: File): Promise<UploadedImage> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await http.post<UploadedImage>(ENDPOINTS.media.upload3d, form)
  return data
}
