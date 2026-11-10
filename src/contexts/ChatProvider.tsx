import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { aiApi, API_MODE, chatApi, tokenStore } from '@/api'
import { toChatMessage, type RawChatMessage } from '@/api/chat.api'
import { mockChatEvents } from '@/api/mock/chatEvents'
import { chatSocket } from '@/api/socket'
import { isStaffAccount } from '@/constants/staff'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useToast } from '@/hooks/useToast'
import type { AiChatImage, ChatMessage, ChatReadEvent, ChatTypingEvent, OpenConversationBody } from '@/types'
import { chatErrorText } from '@/utils/chatErrors'
import { ChatContext, type AiChatEntry, type ChatContextValue, type ChatEventMap, type ChatTab } from './ChatContext'

type Handler = (payload: never) => void

// Mã phiên của trợ lý AI: 1 mã cho mỗi tab trình duyệt, để BE nhớ vài lượt hỏi gần nhất
const AI_SESSION_KEY = 'nexus:ai-session'
function aiSessionId() {
  try {
    const saved = sessionStorage.getItem(AI_SESSION_KEY)
    if (saved) return saved
    const id = crypto.randomUUID()
    sessionStorage.setItem(AI_SESSION_KEY, id)
    return id
  } catch {
    return crypto.randomUUID()
  }
}

// Widget chat (FE-C0, plan chatbox v2): trạng thái widget, 1 kết nối socket /chat cho cả app, badge tin chưa đọc,
// lịch sử trợ lý AI. Đặt trong App (ngoài router) để đổi trang, đổi layout không mất.
export default function ChatProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth()
  const { openModal } = useAuthModal()
  const { showToast } = useToast()
  const userId = user?.id ?? null
  const widgetEnabled = !isStaffAccount(user?.roles)
  const canChat = status === 'authenticated' && Boolean(userId) && widgetEnabled

  const [isOpen, setIsOpen] = useState(false)
  const [tab, setTab] = useState<ChatTab>('ai')
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [openingShopChat, setOpeningShopChat] = useState(false)
  const [socketConnected, setConnected] = useState(false)
  // Chạy mock: không có socket, sự kiện đi qua mockChatEvents nên coi như luôn kết nối
  const connected = canChat && (API_MODE === 'mock' || socketConnected)
  const [unreadTotal, setUnreadTotal] = useState(0)
  const [aiEntries, setAiEntries] = useState<AiChatEntry[]>([])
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
    if (!canChat) return
    try {
      setUnreadTotal((await chatApi.getUnreadSummary()).total)
    } catch (error) {
      console.warn('[chat] Could not load unread summary', error)
    }
  }, [canChat])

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

  // Đăng xuất / đổi tài khoản: xoá mọi thứ của tài khoản trước (đổi state ngay lúc render, không đợi effect)
  const [owner, setOwner] = useState(userId)
  if (owner !== userId) {
    setOwner(userId)
    setActiveConversationId(null)
    setUnreadTotal(0)
    setAiEntries([])
    setTab('ai')
    if (!userId) setIsOpen(false)
  }

  useEffect(() => {
    if (!canChat) return
    let active = true
    chatApi
      .getUnreadSummary()
      .then(({ total }) => active && setUnreadTotal(total))
      .catch((error: unknown) => console.warn('[chat] Could not load unread summary', error))
    return () => {
      active = false
    }
  }, [canChat, userId])

  // ---- Kết nối realtime ----
  useEffect(() => {
    if (!canChat || !userId) return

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
  }, [canChat, userId, dispatch, refreshUnread])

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
        showToast({ type: 'error', title: 'Could not open the chat', message: chatErrorText(error) })
        return false
      } finally {
        setOpeningShopChat(false)
      }
    },
    [userId, canChat, openModal, showToast],
  )

  // ---- Trợ lý AI ----
  const sessionId = useRef<string | null>(null)
  const sendAiMessage = useCallback(async (message: string, image?: AiChatImage & { previewUrl?: string }) => {
    sessionId.current ??= aiSessionId()
    const now = () => new Date().toISOString()
    setAiEntries((list) => [
      ...list,
      {
        id: crypto.randomUUID(),
        role: 'user',
        text: message,
        imageUrl: image?.previewUrl ?? image?.url,
        createdAt: now(),
      },
    ])
    setAiSending(true)
    try {
      const reply = await aiApi.sendAiMessage({
        sessionId: sessionId.current,
        message,
        image: image ? { url: image.url, key: image.key } : undefined,
        context: { currentPath: window.location.pathname },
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
  }, [])
  const resetAi = useCallback(() => setAiEntries([]), [])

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
      unreadTotal: canChat ? unreadTotal : 0,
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
