import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { aiApi, API_MODE, chatApi, tokenStore } from '@/api'
import { toChatMessage, type RawChatMessage } from '@/api/chat.api'
import { mockChatEvents } from '@/api/mock/chatEvents'
import { chatSocket } from '@/api/socket'
import { ROLES } from '@/constants/business'
import { isStaffAccount } from '@/constants/staff'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useToast } from '@/hooks/useToast'
import i18n from '@/i18n'
import type { AiChatImage, ChatMessage, ChatReadEvent, ChatTypingEvent, OpenConversationBody } from '@/types'
import { chatErrorText } from '@/utils/chatErrors'
import { DEFAULT_LANGUAGE, isAppLanguage } from '@/utils/language'
import { ChatContext, type AiChatEntry, type ChatContextValue, type ChatEventMap, type ChatTab } from './ChatContext'

type Handler = (payload: never) => void

// Lịch sử trợ lý AI lưu theo tab trình duyệt (sessionStorage) để F5 không mất: chủ của lịch sử, mã phiên gửi BE
// (BE nhớ vài lượt hỏi gần nhất theo mã này) và các tin. Đóng tab là hết, đúng như phiên chat.
const AI_CHAT_KEY = 'nexus:ai-chat'
const MAX_SAVED_ENTRIES = 60
interface SavedAiChat {
  ownerId: string | null
  sessionId: string
  entries: AiChatEntry[]
}
function loadAiChat(): SavedAiChat {
  try {
    const saved = JSON.parse(sessionStorage.getItem(AI_CHAT_KEY) ?? 'null') as Partial<SavedAiChat> | null
    if (saved && typeof saved.sessionId === 'string' && Array.isArray(saved.entries))
      return {
        ownerId: typeof saved.ownerId === 'string' ? saved.ownerId : null,
        sessionId: saved.sessionId,
        entries: saved.entries,
      }
  } catch {
    // Dữ liệu hỏng hoặc trình duyệt chặn bộ nhớ: bắt đầu lịch sử mới
  }
  return { ownerId: null, sessionId: crypto.randomUUID(), entries: [] }
}

// Widget chat (FE-C0, plan chatbox v2): trạng thái widget, 1 kết nối socket /chat cho cả app, badge tin chưa đọc,
// lịch sử trợ lý AI. Đặt trong App (ngoài router) để đổi trang, đổi layout không mất.
export default function ChatProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth()
  const { openModal } = useAuthModal()
  const { showToast } = useToast()
  const userId = user?.id ?? null
  // Đang tải tài khoản thì chưa hiện widget: Staff / Admin không bị chớp nút chat rồi mất
  const widgetEnabled = status !== 'loading' && !isStaffAccount(user?.roles)
  // canChat: được chat với shop qua widget (người mua). Staff / Admin không có widget.
  const canChat = status === 'authenticated' && Boolean(userId) && widgetEnabled
  // liveChat: mở socket /chat + đếm tin chưa đọc. Người bán luôn cần (trang /seller/messages, badge ở Seller Hub),
  // kể cả tài khoản vừa SELLER vừa STAFF (vd seller.test@nexus.vn): trước đây không mở socket nên phải F5 mới thấy tin
  const liveChat =
    status === 'authenticated' && Boolean(userId) && (widgetEnabled || Boolean(user?.roles.includes(ROLES.SELLER)))

  const [isOpen, setIsOpen] = useState(false)
  const [tab, setTab] = useState<ChatTab>('ai')
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [openingShopChat, setOpeningShopChat] = useState(false)
  const [socketConnected, setConnected] = useState(false)
  // Chạy mock: không có socket, sự kiện đi qua mockChatEvents nên coi như luôn kết nối
  const connected = liveChat && (API_MODE === 'mock' || socketConnected)
  const [unreadTotal, setUnreadTotal] = useState(0)
  const [savedAi] = useState(loadAiChat)
  const [aiEntries, setAiEntries] = useState<AiChatEntry[]>(savedAi.entries)
  const [aiSessionId, setAiSessionId] = useState(savedAi.sessionId)
  const [aiSending, setAiSending] = useState(false)

  // ---- Sự kiện realtime: component đăng ký qua subscribe ----
  const handlers = useRef(new Map<keyof ChatEventMap, Set<Handler>>())
  const dispatch = useCallback(<E extends keyof ChatEventMap>(event: E, payload: ChatEventMap[E]) => {
    handlers.current.get(event)?.forEach((fn) => (fn as (p: ChatEventMap[E]) => void)(payload))
  }, [])
  const subscribe = useCallback<ChatContextValue['subscribe']>((event, handler) => {
    const set = handlers.current.get(event) ?? new Set<Handler>()
    set.add(handler as Handler)
    handlers.current.set(event, set)
    return () => {
      set.delete(handler as Handler)
    }
  }, [])

  // Đang xem đúng hội thoại có tin mới thì không tăng badge (khung chat tự đánh dấu đã đọc)
  const viewing = useRef<string | null>(null)
  useEffect(() => {
    viewing.current = isOpen && tab === 'shop' ? activeConversationId : null
  }, [isOpen, tab, activeConversationId])

  const refreshUnread = useCallback(async () => {
    if (!liveChat) return
    try {
      setUnreadTotal((await chatApi.getUnreadSummary()).total)
    } catch (error) {
      console.warn('[chat] Could not load unread summary', error)
    }
  }, [liveChat])

  const markRead = useCallback(
    async (conversationId: string) => {
      try {
        await chatApi.markRead(conversationId)
      } catch (error) {
        console.warn('[chat] Could not mark conversation as read', error)
      }
      await refreshUnread()
    },
    [refreshUnread],
  )

  // Đăng xuất / đổi tài khoản: xoá mọi thứ của tài khoản trước (đổi state ngay lúc render, không đợi effect).
  // Đợi tải xong tài khoản: lúc F5 user tạm là null, xoá lúc đó là mất lịch sử AI vừa khôi phục.
  // Khách đăng nhập giữa chừng (null → A) thì giữ lịch sử AI; A → khách / A → B thì xoá luôn mã phiên BE.
  const [owner, setOwner] = useState(savedAi.ownerId)
  if (status !== 'loading' && owner !== userId) {
    setOwner(userId)
    setActiveConversationId(null)
    setUnreadTotal(0)
    setTab('ai')
    if (!userId) setIsOpen(false)
    if (owner !== null) {
      setAiEntries([])
      setAiSessionId(crypto.randomUUID())
    }
  }

  useEffect(() => {
    try {
      const saved: SavedAiChat = {
        ownerId: owner,
        sessionId: aiSessionId,
        entries: aiEntries.slice(-MAX_SAVED_ENTRIES),
      }
      sessionStorage.setItem(AI_CHAT_KEY, JSON.stringify(saved))
    } catch {
      // Bộ nhớ đầy / bị chặn: vẫn chat được, chỉ là F5 sẽ mất lịch sử
    }
  }, [owner, aiSessionId, aiEntries])

  useEffect(() => {
    if (!liveChat) return
    let active = true
    chatApi
      .getUnreadSummary()
      .then(({ total }) => active && setUnreadTotal(total))
      .catch((error: unknown) => console.warn('[chat] Could not load unread summary', error))
    return () => {
      active = false
    }
  }, [liveChat, userId])

  // ---- Kết nối realtime ----
  useEffect(() => {
    if (!liveChat || !userId) return

    const onNew = (message: ChatMessage) => {
      if (message.senderId !== userId && viewing.current !== message.conversationId) setUnreadTotal((n) => n + 1)
      dispatch('message:new', message)
    }
    const onRead = (event: ChatReadEvent) => dispatch('message:read', event)
    const onTyping = (event: ChatTypingEvent) => dispatch('typing', event)

    if (API_MODE === 'mock') {
      return mockChatEvents.subscribe((to, event, payload) => {
        if (to !== userId) return
        if (event === 'message:new') onNew(payload as ChatMessage)
        else if (event === 'message:read') onRead(payload as ChatReadEvent)
        else if (event === 'typing:start' || event === 'typing:stop') onTyping(payload as ChatTypingEvent)
      })
    }

    let serverKicks = 0
    const handleNew = (raw: RawChatMessage) => onNew(toChatMessage(raw))
    const handleConnect = () => {
      serverKicks = 0
      setConnected(true)
      // Trong lúc mất kết nối có thể đã có tin mới
      void refreshUnread()
    }
    // BE ngắt khi token hết hạn / sai: gọi 1 API (http tự làm mới token khi 401) rồi kết nối lại, tối đa 3 lần
    const handleDisconnect = (reason: string) => {
      setConnected(false)
      if (reason !== 'io server disconnect' || serverKicks >= 3) return
      serverKicks += 1
      void refreshUnread().then(() => {
        if (tokenStore.get()) chatSocket.connect()
      })
    }

    chatSocket.on('connect', handleConnect)
    chatSocket.on('disconnect', handleDisconnect)
    chatSocket.on('message:new', handleNew)
    chatSocket.on('message:read', onRead)
    chatSocket.on('typing:start', onTyping)
    chatSocket.on('typing:stop', onTyping)
    chatSocket.connect()
    // Đăng xuất ở tab này: ngắt ngay
    const offToken = tokenStore.subscribe((token) => {
      if (!token) chatSocket.disconnect()
    })

    return () => {
      offToken()
      chatSocket.off('connect', handleConnect)
      chatSocket.off('disconnect', handleDisconnect)
      chatSocket.off('message:new', handleNew)
      chatSocket.off('message:read', onRead)
      chatSocket.off('typing:start', onTyping)
      chatSocket.off('typing:stop', onTyping)
      chatSocket.disconnect()
      setConnected(false)
    }
  }, [liveChat, userId, dispatch, refreshUnread])

  const sendTyping = useCallback((conversationId: string, isTyping: boolean) => {
    if (API_MODE === 'mock' || !chatSocket.connected) return
    chatSocket.emit(isTyping ? 'typing:start' : 'typing:stop', { conversationId })
  }, [])

  // ---- Widget ----
  const openWidget = useCallback((next?: ChatTab) => {
    if (next) setTab(next)
    setIsOpen(true)
  }, [])
  const closeWidget = useCallback(() => setIsOpen(false), [])
  const toggleWidget = useCallback(() => setIsOpen((open) => !open), [])

  const openShopChat = useCallback(
    async (body: OpenConversationBody) => {
      if (!userId) {
        openModal('login', { redirectTo: window.location.pathname + window.location.search })
        return false
      }
      if (!canChat) return false
      setOpeningShopChat(true)
      try {
        const conversation = await chatApi.openConversation(body)
        setActiveConversationId(conversation.id)
        setTab('shop')
        setIsOpen(true)
        return true
      } catch (error) {
        showToast({ type: 'error', title: i18n.t('widget.openFailed', { ns: 'chat' }), message: chatErrorText(error) })
        return false
      } finally {
        setOpeningShopChat(false)
      }
    },
    [userId, canChat, openModal, showToast],
  )

  // ---- Trợ lý AI ----
  const sendAiMessage = useCallback(
    async (message: string, image?: AiChatImage & { previewUrl?: string }) => {
      const now = () => new Date().toISOString()
      setAiEntries((list) => [
        ...list,
        {
          id: crypto.randomUUID(),
          role: 'user',
          text: message,
          // Link ảnh đã upload: link blob: của ảnh xem trước bị thu hồi ngay khi gửi và cũng không còn sau F5
          imageUrl: image?.url ?? image?.previewUrl,
          createdAt: now(),
        },
      ])
      setAiSending(true)
      try {
        const reply = await aiApi.sendAiMessage({
          sessionId: aiSessionId,
          message,
          image: image ? { url: image.url, key: image.key } : undefined,
          // AI trả lời theo ngôn ngữ giao diện (BE bd66053 nhận context.language)
          context: {
            currentPath: window.location.pathname,
            language: isAppLanguage(i18n.language) ? i18n.language : DEFAULT_LANGUAGE,
          },
        })
        setAiEntries((list) => [
          ...list,
          { id: crypto.randomUUID(), role: 'assistant', text: reply.reply, reply, createdAt: now() },
        ])
      } catch (error) {
        console.warn('[ai] Assistant request failed', error)
        setAiEntries((list) => [
          ...list,
          { id: crypto.randomUUID(), role: 'assistant', text: '', error: chatErrorText(error), createdAt: now() },
        ])
      } finally {
        setAiSending(false)
      }
    },
    [aiSessionId],
  )
  // Chat mới: đổi luôn mã phiên, nếu không BE vẫn nhớ các câu hỏi cũ dù khung chat đã trống
  const resetAi = useCallback(() => {
    setAiEntries([])
    setAiSessionId(crypto.randomUUID())
  }, [])

  const value = useMemo<ChatContextValue>(
    () => ({
      widgetEnabled,
      canChat,
      isOpen,
      openWidget,
      closeWidget,
      toggleWidget,
      tab,
      setTab,
      activeConversationId,
      setActiveConversationId,
      openShopChat,
      openingShopChat,
      connected,
      unreadTotal: liveChat ? unreadTotal : 0,
      refreshUnread,
      markRead,
      subscribe,
      sendTyping,
      aiEntries,
      aiSending,
      sendAiMessage,
      resetAi,
    }),
    [
      widgetEnabled,
      canChat,
      liveChat,
      isOpen,
      openWidget,
      closeWidget,
      toggleWidget,
      tab,
      activeConversationId,
      openShopChat,
      openingShopChat,
      connected,
      unreadTotal,
      refreshUnread,
      markRead,
      subscribe,
      sendTyping,
      aiEntries,
      aiSending,
      sendAiMessage,
      resetAi,
    ],
  )

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}
