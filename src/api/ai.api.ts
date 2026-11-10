// Trợ lý mua sắm AI: POST /ai/chat (plan chatbox v2 mục 4.5). BE chưa làm: khi chạy dev, BE trả 404 thì
// api/index.ts tự dùng câu trả lời mẫu (ai.mock.ts). Không bắt buộc đăng nhập; gửi ảnh thì cần đăng nhập.
// Giá BE gửi dạng chuỗi decimal, đổi sang number ở đây.
import type { AiChatBody, AiChatReply, AiProductCard } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

type RawProduct = Omit<AiProductCard, 'minPrice' | 'originalPrice'> & {
  minPrice: number | string
  originalPrice: number | string | null
}

export async function sendAiMessage(body: AiChatBody): Promise<AiChatReply> {
  const { data } = await http.post<Omit<AiChatReply, 'products'> & { products: RawProduct[] }>(ENDPOINTS.ai.chat, body)
  return {
    ...data,
    products: data.products.map((p) => ({
      ...p,
      minPrice: Number(p.minPrice),
      originalPrice: p.originalPrice === null ? null : Number(p.originalPrice),
    })),
  }
}
