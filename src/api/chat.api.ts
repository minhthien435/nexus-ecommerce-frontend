// Chat 1-1 người mua ↔ shop (BE main f31bfaf, danh sách có shop / buyer / myUnreadCount từ 8f1c2d9). Cần đăng nhập.
// Giữ đúng field BE trả; chỉ đổi tiền dạng chuỗi trong context (minPrice, totalAmount) sang number.
// Gửi tin bằng REST, nhận tin của người kia qua socket /chat (ChatProvider).
import type {
  ChatConversation,
  ChatHistoryPage,
  ChatMessage,
  ChatReadResult,
  OpenConversationBody,
  OpenedConversation,
  SendChatMessageBody,
  SendChatMessageResult,
} from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

type Money = number | string | null

/** Tin nhắn đúng như BE gửi (REST và socket message:new) */
export type RawChatMessage = Omit<ChatMessage, 'context'> & { context: Record<string, unknown> | null }

const toNumber = (value: Money) => (value === null || value === undefined || value === '' ? null : Number(value))

/** Đổi tiền trong thẻ sản phẩm / đơn hàng sang number. Dùng cho cả tin nhận qua socket */
export function toChatMessage(raw: RawChatMessage): ChatMessage {
  if (raw.type === 'PRODUCT' && raw.context) {
    return { ...raw, context: { ...raw.context, minPrice: toNumber(raw.context.minPrice as Money) } } as ChatMessage
  }
  if (raw.type === 'ORDER' && raw.context) {
    return {
      ...raw,
      context: { ...raw.context, totalAmount: toNumber(raw.context.totalAmount as Money) ?? 0 },
    } as ChatMessage
  }
  return raw as ChatMessage
}

// POST /chat/conversations: tìm hoặc mở hội thoại với shop (chỉ người mua). Kèm productSlug / orderNumber thì BE
// tự thêm thẻ sản phẩm / đơn hàng (cùng thẻ trong 5 phút thì không thêm lại)
export async function openConversation(body: OpenConversationBody): Promise<OpenedConversation> {
  const { data } = await http.post<OpenedConversation>(ENDPOINTS.chat.conversations, body)
  return data
}

// GET /chat/conversations?page&limit: hội thoại của người đang đăng nhập (cả vai người mua lẫn người bán), mới nhất
// trước. BE phân trang (tối đa 100 / trang); widget và trang người bán lấy 1 trang 100 hội thoại gần nhất
export async function listConversations(limit = 100): Promise<ChatConversation[]> {
  const { data } = await http.get<ChatConversation[]>(ENDPOINTS.chat.conversations, { params: { page: 1, limit } })
  return data
}

// GET /chat/conversations/:id/messages?cursor&limit: mới nhất trước; cursor = nextCursor của trang trước
export async function getMessages(conversationId: string, cursor?: string, limit = 30): Promise<ChatHistoryPage> {
  const { data } = await http.get<{ items: RawChatMessage[]; nextCursor: string | null }>(
    ENDPOINTS.chat.messages(conversationId),
    {
      params: { cursor, limit },
    },
  )
  return { items: data.items.map(toChatMessage), nextCursor: data.nextCursor }
}

// POST /chat/conversations/:id/messages: gửi lại cùng clientMessageId thì BE trả tin cũ, duplicate = true
export async function sendMessage(conversationId: string, body: SendChatMessageBody): Promise<SendChatMessageResult> {
  const { data } = await http.post<{ message: RawChatMessage; duplicate: boolean }>(
    ENDPOINTS.chat.messages(conversationId),
    body,
  )
  return { message: toChatMessage(data.message), duplicate: data.duplicate }
}

// PATCH /chat/conversations/:id/read: đánh dấu đã đọc tin của người kia, BE báo message:read cho họ
export async function markRead(conversationId: string): Promise<ChatReadResult> {
  const { data } = await http.patch<ChatReadResult>(ENDPOINTS.chat.read(conversationId))
  return data
}

// GET /chat/unread-summary: tổng tin chưa đọc của mọi hội thoại (badge trên Header)
export async function getUnreadSummary(): Promise<{ total: number }> {
  const { data } = await http.get<{ total: number }>(ENDPOINTS.chat.unreadSummary)
  return data
}
