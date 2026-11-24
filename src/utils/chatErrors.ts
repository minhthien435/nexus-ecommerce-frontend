import { toApiError } from '@/api'
import i18n from '@/i18n'
import { en, type Resources } from '@/locales/en'

type ChatErrorCode = keyof Resources['chat']['errors']

// Lỗi chat / trợ lý AI → câu cho người dùng. Mã theo plan chatbox v2 (mục 3.7, 4.5).
// BE chat hiện (f31bfaf) chưa gửi mã riêng, chỉ có câu tiếng Anh: tạm nhận theo câu đó (PATTERNS) tới khi BE thêm mã.
// Lỗi gốc vẫn nằm trong error.detail / console, không hiện ra giao diện.
// Câu cho từng mã lỗi chat / AI nằm trong chat.json → errors (có bản en và vi)
const isChatErrorCode = (code: string): code is ChatErrorCode => Object.hasOwn(en.chat.errors, code)

// Câu BE đang gửi (chưa có mã) → mã ở trên
const PATTERNS: [RegExp, ChatErrorCode][] = [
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
  if (isChatErrorCode(apiError.errorCode)) return apiError.errorCode
  const raw = `${apiError.detail ?? ''} ${apiError.message}`
  return PATTERNS.find(([pattern]) => pattern.test(raw))?.[1] ?? ''
}

export function chatErrorText(error: unknown): string {
  const code = chatErrorCode(error)
  return isChatErrorCode(code) ? i18n.t(`errors.${code}`, { ns: 'chat' }) : toApiError(error).message
}
