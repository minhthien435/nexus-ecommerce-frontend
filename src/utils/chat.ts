import type { ChatConversation, ChatRole } from '@/types'

/**
 * Vai trò của mình trong 1 hội thoại. BE (8f1c2d9) chưa gửi trường vai trò: \`buyer\` chỉ có khi mình là người bán,
 * nên có \`buyer\` → SELLER, không có → BUYER. BE thêm myRole thì đọc thẳng trường đó ở đây.
 */
export const chatRoleOf = (conversation: Pick<ChatConversation, 'buyer'>): ChatRole =>
  conversation.buyer ? 'SELLER' : 'BUYER'
