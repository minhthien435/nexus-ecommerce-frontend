import { toApiError } from '@/api'

// Lỗi chat / trợ lý AI → câu cho người dùng. Mã theo plan chatbox v2 (mục 3.7, 4.5).
// BE chat hiện (f31bfaf) chưa gửi mã riêng, chỉ có câu tiếng Anh: tạm nhận theo câu đó (PATTERNS) tới khi BE thêm mã.
// Lỗi gốc vẫn nằm trong error.detail / console, không hiện ra giao diện.
const MESSAGES: Record<string, string> = {
  CHAT_SHOP_NOT_FOUND: 'This shop is not available for chat right now.',
  CHAT_OWN_SHOP: 'This is your own shop, so you cannot chat with it.',
  CHAT_CONTEXT_CONFLICT: 'Please share either a product or an order, not both.',
  CHAT_PRODUCT_NOT_FOUND: 'This product is no longer available.',
  CHAT_ORDER_NOT_FOUND: 'This order could not be found for this shop.',
  CHAT_CONVERSATION_NOT_FOUND: 'This conversation is no longer available.',
  CHAT_TEXT_REQUIRED: 'Please type a message first.',
  CHAT_IMAGE_INVALID: 'This image cannot be sent. Use a JPG, PNG, WebP or GIF up to 5 MB.',
  CHAT_CLIENT_ID_CONFLICT: 'This message could not be sent. Please type it again.',
  CHAT_SHOP_UNAVAILABLE: 'This shop is closed, so new messages cannot be sent.',
  CHAT_INVALID_CURSOR: 'Could not load older messages. Please reopen the conversation.',
  AI_MESSAGE_INVALID: 'Please type a question up to 1,000 characters.',
  AI_IMAGE_INVALID: 'This image cannot be used. Please upload it again.',
  AI_IMAGE_LOGIN_REQUIRED: 'Please log in to search by image.',
  AI_RATE_LIMITED: 'You are sending messages too fast. Please wait a moment.',
  AI_UNAVAILABLE: 'The shopping assistant is busy right now. Please try again, or search the catalog.',
  NETWORK_ERROR: 'You are offline or the server is unreachable. Please check your connection.',
}

// Câu BE đang gửi (chưa có mã) → mã ở trên
const PATTERNS: [RegExp, string][] = [
  [/active shop not found/i, 'CHAT_SHOP_NOT_FOUND'],
  [/own shop/i, 'CHAT_OWN_SHOP'],
  [/choose one context/i, 'CHAT_CONTEXT_CONFLICT'],
  [/product not found/i, 'CHAT_PRODUCT_NOT_FOUND'],
  [/order not found/i, 'CHAT_ORDER_NOT_FOUND'],
  [/conversation not found/i, 'CHAT_CONVERSATION_NOT_FOUND'],
  [/message text is required/i, 'CHAT_TEXT_REQUIRED'],
  [/invalid image|not from nexus chat storage/i, 'CHAT_IMAGE_INVALID'],
  [/clientmessageid already used/i, 'CHAT_CLIENT_ID_CONFLICT'],
  [/invalid cursor/i, 'CHAT_INVALID_CURSOR'],
]

/** Mã lỗi chat / AI (kể cả khi BE chỉ gửi câu chữ), '' nếu không nhận ra */
export function chatErrorCode(error: unknown): string {
  const apiError = toApiError(error)
  if (MESSAGES[apiError.errorCode]) return apiError.errorCode
  const raw = `${apiError.detail ?? ''} ${apiError.message}`
  return PATTERNS.find(([pattern]) => pattern.test(raw))?.[1] ?? ''
}

export function chatErrorText(error: unknown): string {
  const code = chatErrorCode(error)
  return code ? MESSAGES[code] : toApiError(error).message
}
