import { createContext } from 'react'
import type {
  AiChatImage,
  AiChatReply,
  ChatMessage,
  ChatReadEvent,
  ChatTypingEvent,
  OpenConversationBody,
} from '@/types'

export type ChatTab = 'ai' | 'shop'

/** Sự kiện realtime của chat (socket /chat khi chạy real, mockChatEvents khi chạy mock) */
export interface ChatEventMap {
  'message:new': ChatMessage
  'message:read': ChatReadEvent
  typing: ChatTypingEvent
}

/** 1 lượt hỏi / đáp với trợ lý AI, giữ trong Provider để đổi trang không mất */
export interface AiChatEntry {
  id: string
  role: 'user' | 'assistant'
  text: string
  /** Ảnh người dùng gửi kèm (link đã upload) */
  imageUrl?: string
  /** Câu trả lời đầy đủ của AI (thẻ sản phẩm, action, gợi ý) */
  reply?: AiChatReply
  /** Câu lỗi thân thiện khi AI không trả lời được */
  error?: string
  createdAt: string
}

export interface ChatContextValue {
  /** Hiện widget không: ẩn với tài khoản Staff / Admin (khách chưa đăng nhập vẫn dùng tab AI) */
  widgetEnabled: boolean
  /** Dùng được chat với shop không: đã đăng nhập và không phải Staff / Admin */
  canChat: boolean
  isOpen: boolean
  openWidget: (tab?: ChatTab) => void
  closeWidget: () => void
  toggleWidget: () => void
  tab: ChatTab
  setTab: (tab: ChatTab) => void
  /** Hội thoại đang mở trong tab Tin nhắn Shop (null = đang xem danh sách) */
  activeConversationId: string | null
  setActiveConversationId: (id: string | null) => void
  /** Nút "Chat with shop" / "Contact shop about this order": mở hoặc tạo hội thoại rồi mở widget. Khách thì mời đăng nhập */
  openShopChat: (body: OpenConversationBody) => Promise<boolean>
  openingShopChat: boolean
  /** Socket đang kết nối (chạy mock luôn true) */
  connected: boolean
  /** Tổng tin chưa đọc (badge trên Header, menu Seller Hub) */
  unreadTotal: number
  refreshUnread: () => Promise<void>
  /** Đánh dấu đã đọc 1 hội thoại rồi cập nhật badge */
  markRead: (conversationId: string) => Promise<void>
  /** Nghe 1 sự kiện realtime; trả hàm huỷ (gọi khi unmount) */
  subscribe: <E extends keyof ChatEventMap>(event: E, handler: (payload: ChatEventMap[E]) => void) => () => void
  /** Báo người kia mình đang / đã ngừng soạn tin */
  sendTyping: (conversationId: string, isTyping: boolean) => void
  /** Trợ lý AI: lịch sử hỏi / đáp của phiên này */
  aiEntries: AiChatEntry[]
  aiSending: boolean
  sendAiMessage: (message: string, image?: AiChatImage & { previewUrl?: string }) => Promise<void>
  resetAi: () => void
}

// Dùng qua hook useChat()
export const ChatContext = createContext<ChatContextValue | null>(null)
