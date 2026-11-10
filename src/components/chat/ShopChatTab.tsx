import EmptyState from '@/components/common/EmptyState'

// Tab "Shop messages" trong widget: CHỖ TRỐNG cho FE-C4 (Nguyên) — danh sách hội thoại + ChatThread (FE-C3).
// Dữ liệu và realtime đã có sẵn: chatApi.listConversations / getMessages / sendMessage, useChat() (activeConversationId,
// subscribe('message:new' | 'message:read' | 'typing'), markRead, sendTyping). Xem doc phân công FE Chatbox.
export default function ShopChatTab() {
  return (
    <EmptyState
      icon="storefront"
      title="Shop messages are on the way"
      description="Soon you can chat with shops about products and your orders right here."
      className="flex-1 border-0"
    />
  )
}
