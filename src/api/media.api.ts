// Tải ảnh lên BE (kéo thả ảnh sản phẩm, logo, bìa shop). BE CHƯA CÓ API: đề xuất POST /media/upload, multipart trường
// "file", trả { url } (link https lưu trên Supabase Storage). Chưa có route thì ô kéo thả báo "chưa hỗ trợ, dán link".
// Không dùng dữ liệu mẫu khi chạy real: link mẫu không lưu được lên BE.
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

export interface UploadedImage {
  url: string
}

export async function uploadImage(file: File): Promise<UploadedImage> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await http.post<UploadedImage>(ENDPOINTS.media.upload, form)
  return data
}
