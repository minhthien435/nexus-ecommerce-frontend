// Trợ lý mua sắm AI: POST /ai/chat (BE de66f50, module ai-assistant; hợp đồng theo plan chatbox v2 mục 4.5).
// Không bắt buộc đăng nhập; gửi ảnh thì cần đăng nhập (ảnh JPG / PNG / WebP đã upload vào folder ai).
// Thẻ sản phẩm: BE gửi giá dạng chuỗi decimal (có thể null) và có thể bỏ trống imageUrl / originalPrice / unitsSold /
// shop → đổi giá sang number, trường thiếu về null. Khi chạy dev mà BE chưa có route thì api/index.ts dùng câu trả lời mẫu.
import type { AiAction, AiAuctionCard, AiChatBody, AiChatReply, AiProductCard } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

type Money = number | string | null | undefined

interface RawProduct {
  slug: string
  name: string
  imageUrl?: string | null
  minPrice: Money
  originalPrice?: Money
  unitsSold?: number | null
  shop?: { name: string; slug: string } | null
}

interface RawAuction {
  id: string
  auctionId?: string
  code?: string | null
  title: string
  imageUrl?: string | null
  status: string
  currentPrice: number | string
  bidStep: number | string
  minNextBid: number | string
  bidCount: number
  startTime?: string | null
  endTime: string
  has3dModel?: boolean
}

interface RawReply {
  reply: string
  products?: RawProduct[]
  auctions?: RawAuction[]
  action?: AiAction | null
  suggestions?: string[]
}

const toMoney = (value: Money) => (value === null || value === undefined || value === '' ? null : Number(value))

const toCard = (p: RawProduct): AiProductCard => ({
  slug: p.slug,
  name: p.name,
  imageUrl: p.imageUrl ?? null,
  minPrice: toMoney(p.minPrice),
  originalPrice: toMoney(p.originalPrice),
  unitsSold: p.unitsSold ?? null,
  shop: p.shop ?? null,
})

const toAuctionCard = (a: RawAuction): AiAuctionCard => ({
  id: a.id,
  auctionId: a.auctionId ?? a.id,
  code: a.code ?? null,
  title: a.title,
  imageUrl: a.imageUrl ?? null,
  status: a.status,
  currentPrice: Number(a.currentPrice),
  bidStep: Number(a.bidStep),
  minNextBid: Number(a.minNextBid),
  bidCount: Number(a.bidCount ?? 0),
  startTime: a.startTime ?? null,
  endTime: a.endTime,
  has3dModel: Boolean(a.has3dModel),
})

export async function sendAiMessage(body: AiChatBody): Promise<AiChatReply> {
  const { data } = await http.post<RawReply>(ENDPOINTS.ai.chat, body)
  return {
    reply: data.reply,
    products: (data.products ?? []).map(toCard),
    auctions: (data.auctions ?? []).map(toAuctionCard),
    action: data.action ?? null,
    suggestions: data.suggestions ?? [],
  }
}
