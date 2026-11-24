import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { chatApi, sellerShopApi } from '@/api'
import Icon from '@/components/common/Icon'
import EmptyState from '@/components/common/EmptyState'
import ImageLightbox from '@/components/chat/ImageLightbox'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import { useChat } from '@/hooks/useChat'
import { useChatImageUpload } from '@/hooks/useChatImageUpload'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { ChatConversation, ChatMessage, MyShop } from '@/types'
import { chatRoleOf } from '@/utils/chat'
import { chatErrorText } from '@/utils/chatErrors'
import { currentIntlLocale, formatMoney } from '@/utils/format'

// BE (8f1c2d9) báo message:new cho cả người gửi: tin có thể tới qua socket trước response REST → không thêm trùng
const appendUnique = (list: ChatMessage[], message: ChatMessage) =>
  list.some((m) => m.id === message.id || m.clientMessageId === message.clientMessageId) ? list : [...list, message]

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatChatTime(isoString: string | null, t: TFunction<'seller'>): string {
  if (!isoString) return ''
  const date = new Date(isoString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)

  if (diffMins < 1) return t('messages.justNow')
  if (diffMins < 60) return t('messages.minutesAgo', { count: diffMins })

  const locale = currentIntlLocale()
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24 && date.getDate() === now.getDate()) {
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  }

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  ) {
    return t('messages.yesterday')
  }

  return date.toLocaleDateString(locale, { day: '2-digit', month: 'short' })
}

function groupDateLabel(isoString: string, t: TFunction<'seller'>): string {
  const date = new Date(isoString)
  const now = new Date()
  if (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  ) {
    return t('messages.today')
  }
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  ) {
    return t('messages.yesterday')
  }
  return date.toLocaleDateString(currentIntlLocale(), { day: '2-digit', month: 'short', year: 'numeric' })
}

/**
 * Trang quản lý tin nhắn của người bán (/seller/messages - FE-C6).
 * Bố cục 2 cột (danh sách khách hàng bên trái, khung hội thoại bên phải).
 * Hỗ trợ URL search param (?c=<id>), gửi tin nhắn chữ & ảnh, socket realtime.
 */
export default function SellerMessagesPage() {
  const { t } = useTranslation('seller')
  const { user } = useAuth()
  const { showToast } = useToast()
  const { subscribe, markRead, sendTyping } = useChat()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeId = searchParams.get('c')

  const [shop, setShop] = useState<MyShop | null>(null)
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [conversationsLoaded, setConversationsLoaded] = useState(false)
  const loadingConversations = !conversationsLoaded
  const [search, setSearch] = useState('')

  // Tin nhắn của hội thoại đang chọn
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loadedId, setLoadedId] = useState<string | null>(null)
  const loadingMessages = Boolean(activeId && loadedId !== activeId)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [customerTyping, setCustomerTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  // Upload ảnh cho ô soạn tin nhắn chat
  const {
    pick: pickImage,
    preview: imagePreview,
    uploading: uploadingImage,
    clear: clearImage,
    handlePaste,
    handleDrop,
    handleDragOver,
  } = useChatImageUpload('chat')

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 1. Tải thông tin shop của seller (để kiểm tra shop có bị CLOSED/SUSPENDED không)
  useEffect(() => {
    sellerShopApi
      .getMyShop()
      .then((s) => setShop(s))
      .catch((err) => console.warn('[SellerMessages] Could not load shop profile', err))
  }, [])

  // 2. Tải danh sách hội thoại
  const loadConversations = useCallback(async () => {
    try {
      const data = await chatApi.listConversations()
      const sorted = data.filter((c) => chatRoleOf(c) === 'SELLER').sort((a, b) => {
        const timeA = new Date(a.lastMessageAt || a.createdAt).getTime()
        const timeB = new Date(b.lastMessageAt || b.createdAt).getTime()
        return timeB - timeA
      })
      setConversations(sorted)
    } catch (err) {
      console.error('[SellerMessages] Could not load conversations', err)
      showToast({ type: 'error', title: t('messages.loadErrorTitle'), message: t('messages.loadErrorMessage') })
    } finally {
      setConversationsLoaded(true)
    }
  }, [showToast, t])

  useEffect(() => {
    let active = true
    chatApi
      .listConversations()
      .then((data) => {
        if (!active) return
        // Danh sách BE gồm cả hội thoại mình là người mua: trang này chỉ lấy hội thoại của shop mình
        const sorted = data.filter((c) => chatRoleOf(c) === 'SELLER').sort((a, b) => {
          const timeA = new Date(a.lastMessageAt || a.createdAt).getTime()
          const timeB = new Date(b.lastMessageAt || b.createdAt).getTime()
          return timeB - timeA
        })
        setConversations(sorted)
        setConversationsLoaded(true)
      })
      .catch((err) => {
        if (!active) return
        console.error('[SellerMessages] Could not load conversations', err)
        setConversationsLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  // 3. Tải tin nhắn khi đổi hội thoại active
  useEffect(() => {
    if (!activeId) return

    let isMounted = true

    chatApi
      .getMessages(activeId)
      .then((page) => {
        if (!isMounted) return
        // getMessages trả mới nhất trước, hiển thị trên giao diện từ cũ tới mới
        setMessages([...page.items].reverse())
        setNextCursor(page.nextCursor)
        setLoadedId(activeId)
        // Đánh dấu đã đọc
        void markRead(activeId)
        setConversations((prev) =>
          prev.map((c) => (c.id === activeId ? { ...c, myUnreadCount: 0 } : c)),
        )
      })
      .catch((err) => {
        if (!isMounted) return
        console.error('[SellerMessages] Could not load messages', err)
        setLoadedId(activeId)
        showToast({ type: 'error', title: t('messages.loadErrorTitle'), message: chatErrorText(err) })
      })

    return () => {
      isMounted = false
    }
  }, [activeId, markRead, showToast, t])

  // Tải thêm tin nhắn cũ hơn khi cuộn lên đầu
  const handleLoadOlder = async () => {
    if (!activeId || !nextCursor || loadingOlder) return
    const container = messagesContainerRef.current
    const prevScrollHeight = container?.scrollHeight ?? 0
    const prevScrollTop = container?.scrollTop ?? 0

    try {
      setLoadingOlder(true)
      const page = await chatApi.getMessages(activeId, nextCursor)
      setMessages((prev) => [...[...page.items].reverse(), ...prev])
      setNextCursor(page.nextCursor)

      // Giữ nguyên vị trí cuộn sau khi tải thêm tin cũ
      requestAnimationFrame(() => {
        if (container) {
          const newScrollHeight = container.scrollHeight
          container.scrollTop = prevScrollTop + (newScrollHeight - prevScrollHeight)
        }
      })
    } catch (err) {
      console.error('[SellerMessages] Could not load older messages', err)
    } finally {
      setLoadingOlder(false)
    }
  }

  // Tự động cuộn xuống cuối khi có tin mới / khách bắt đầu soạn (để thấy bong bóng 3 chấm)
  useEffect(() => {
    if (!loadingMessages && !loadingOlder) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, loadingMessages, loadingOlder, customerTyping])

  // 4. Lắng nghe sự kiện socket realtime
  useEffect(() => {
    const unsubNew = subscribe('message:new', (msg) => {
      // Nếu tin thuộc hội thoại đang mở
      if (activeId && msg.conversationId === activeId) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id || m.clientMessageId === msg.clientMessageId)) {
            return prev
          }
          return [...prev, msg]
        })
        // Tin của khách tới thì khách đã gửi xong: tắt 3 chấm (không đợi typing:stop)
        if (msg.senderRole === 'BUYER') setCustomerTyping(false)
        void markRead(activeId)
      }

      // Cập nhật danh sách hội thoại bên trái
      setConversations((prev) => {
        const index = prev.findIndex((c) => c.id === msg.conversationId)
        if (index === -1) {
          void loadConversations()
          return prev
        }
        const target = { ...prev[index] }
        target.lastMessageAt = msg.createdAt
        target.lastMessagePreview =
          msg.type === 'TEXT'
            ? msg.text
            : msg.type === 'IMAGE'
              ? t('messages.attachmentImage')
              : msg.type === 'PRODUCT'
                ? t('messages.attachmentProduct')
                : t('messages.attachmentOrder')

        if (msg.conversationId === activeId) {
          target.myUnreadCount = 0
        } else if (msg.senderRole === 'BUYER') {
          target.myUnreadCount += 1
        }

        const remaining = prev.filter((_, i) => i !== index)
        return [target, ...remaining]
      })
    })

    const unsubRead = subscribe('message:read', (evt) => {
      // BE báo "đã đọc" cho cả chính mình (đồng bộ nhiều tab): chỉ khách đọc mới làm tin của shop thành Seen
      if (activeId && evt.conversationId === activeId && evt.userId !== user?.id) {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.senderRole === 'SELLER' && !m.readAt) {
              return { ...m, readAt: evt.readAt }
            }
            return m
          }),
        )
      }
    })

    const unsubTyping = subscribe('typing', (evt) => {
      if (activeId && evt.conversationId === activeId && evt.userId !== user?.id) {
        setCustomerTyping(evt.isTyping)
      }
    })

    return () => {
      unsubNew()
      unsubRead()
      unsubTyping()
    }
  }, [activeId, user?.id, subscribe, markRead, loadConversations, t])

  // Xử lý gửi tin nhắn
  const handleSendMessage = async () => {
    if (!activeId || sending || uploadingImage) return
    const trimmed = draft.trim()
    if (!trimmed && !imagePreview) return

    setSending(true)
    const clientMessageId = crypto.randomUUID()

    try {
      let latestMessage: ChatMessage | null = null

      if (imagePreview) {
        const payload = {
          clientMessageId,
          type: 'IMAGE' as const,
          image: {
            url: imagePreview.url,
            key: imagePreview.key,
            size: imagePreview.size,
            mimeType: imagePreview.mimeType,
          },
        }
        clearImage()
        const res = await chatApi.sendMessage(activeId, payload)
        latestMessage = res.message
        setMessages((prev) => appendUnique(prev, res.message))
      }

      if (trimmed) {
        const textPayload = {
          clientMessageId: imagePreview ? crypto.randomUUID() : clientMessageId,
          type: 'TEXT' as const,
          text: trimmed,
        }
        setDraft('')
        const res = await chatApi.sendMessage(activeId, textPayload)
        latestMessage = res.message
        setMessages((prev) => appendUnique(prev, res.message))
      }

      // Thông báo dừng typing
      sendTyping(activeId, false)

      // Cập nhật tại chỗ danh sách hội thoại từ response 200/201 của BE (In-place update)
      // Dồn hội thoại vừa gửi lên đầu danh sách, cập nhật tin cuối, không cần gọi lại API
      if (latestMessage) {
        setConversations((prev) => {
          const index = prev.findIndex((c) => c.id === activeId)
          if (index === -1) return prev
          const target = {
            ...prev[index],
            lastMessageAt: latestMessage.createdAt,
            lastMessagePreview: latestMessage.type === 'TEXT' ? latestMessage.text : t('messages.attachmentImage'),
            myUnreadCount: 0,
          }
          return [target, ...prev.filter((_, i) => i !== index)]
        })
      }
    } catch (err) {
      console.error('[SellerMessages] Send failed', err)
      showToast({ type: 'error', title: t('messages.sendErrorTitle'), message: chatErrorText(err) })
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void handleSendMessage()
    }
  }

  const handleTextChange = (value: string) => {
    setDraft(value)
    if (!activeId) return
    sendTyping(activeId, true)
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(() => {
      sendTyping(activeId, false)
    }, 2000)
  }

  const handleSelectConversation = (id: string) => {
    if (id !== activeId) {
      setMessages([])
      setNextCursor(null)
      setCustomerTyping(false)
      clearImage()
      setDraft('')
    }
    setSearchParams({ c: id })
  }

  const handleBack = () => {
    setMessages([])
    setNextCursor(null)
    setCustomerTyping(false)
    clearImage()
    setDraft('')
    setSearchParams({})
  }

  const activeConversation = conversations.find((c) => c.id === activeId)
  const isShopDisabled = shop ? shop.status !== 'ACTIVE' : false

  const filteredConversations = conversations.filter((c) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    const name = c.buyer?.fullName?.toLowerCase() ?? ''
    const preview = c.lastMessagePreview?.toLowerCase() ?? ''
    return name.includes(q) || preview.includes(q)
  })

  const shopStatusText = shop ? t(`messages.shopStatuses.${shop.status}` as never) : ''

  return (
    <div className="flex flex-col h-[calc(100dvh-64px)] lg:h-dvh bg-canvas">
      {/* Tiêu đề trang & cảnh báo trạng thái Shop */}
      <div className="border-b border-line bg-surface px-4 py-3 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="m-0 text-lg font-bold text-ink">{t('messages.title')}</h1>
            <p className="m-0 text-xs text-muted">{t('messages.subtitle')}</p>
          </div>
          {isShopDisabled && (
            <span className="rounded bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">
              {t('messages.shopDisabledBadge', { status: shopStatusText })}
            </span>
          )}
        </div>
      </div>

      {/* Khung nội dung 2 cột */}
      <div className="flex-1 flex overflow-hidden">
        {/* CỘT TRÁI: DANH SÁCH KHÁCH HÀNG (Ẩn trên điện thoại khi đang mở 1 hội thoại) */}
        <aside
          aria-label={t('messages.conversationListAria')}
          className={cn(
            'w-full md:w-80 lg:w-96 border-r border-line bg-surface flex flex-col shrink-0',
            activeId ? 'hidden md:flex' : 'flex',
          )}
        >
          {/* Ô tìm kiếm khách hàng */}
          <div className="p-3 border-b border-line">
            <div className="relative flex items-center">
              <Icon
                name="search"
                className="absolute left-2.5 text-muted text-[18px] pointer-events-none"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('messages.searchPlaceholder')}
                aria-label={t('messages.searchAria')}
                className="w-full rounded border border-line bg-canvas pl-9 pr-3 py-1.5 text-xs text-ink placeholder:text-muted outline-none focus:border-action"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 text-muted hover:text-ink cursor-pointer"
                  aria-label={t('messages.clearSearchAria')}
                >
                  <Icon name="close" className="text-[16px]" />
                </button>
              )}
            </div>
          </div>

          {/* Danh sách các hội thoại */}
          <div className="flex-1 overflow-y-auto divide-y divide-line/40">
            {loadingConversations ? (
              <div className="flex flex-col items-center justify-center p-8 text-center text-muted text-xs gap-2">
                <Icon name="progress_activity" className="text-xl animate-spin text-action" />
                <span>{t('messages.loadingConversations')}</span>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-6">
                {conversations.length === 0 ? (
                  <EmptyState
                    icon="chat"
                    title={t('messages.emptyTitle')}
                    description={t('messages.emptyDesc')}
                    className="border-0 p-0"
                  />
                ) : (
                  <p className="m-0 text-center text-xs text-muted">{t('messages.noMatch')}</p>
                )}
              </div>
            ) : (
              filteredConversations.map((c) => {
                const isSelected = c.id === activeId
                const unread = c.myUnreadCount
                const buyerName = c.buyer?.fullName || t('messages.customerFallback')
                const avatar = c.buyer?.avatarUrl

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectConversation(c.id)}
                    className={cn(
                      'w-full flex items-center gap-3 p-3 text-left transition-colors cursor-pointer border-0',
                      isSelected ? 'bg-line/40 font-medium' : 'bg-surface hover:bg-canvas/80',
                    )}
                  >
                    {/* Avatar */}
                    <div className="relative shrink-0">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt=""
                          className="size-10 rounded-full object-cover border border-line"
                        />
                      ) : (
                        <div className="size-10 rounded-full bg-line/80 flex items-center justify-center text-xs font-bold text-ink">
                          {initialsOf(buyerName)}
                        </div>
                      )}
                      {unread > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-destructive ring-2 ring-surface" />
                      )}
                    </div>

                    {/* Tên khách & nội dung tóm tắt */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span
                          className={cn(
                            'truncate text-xs text-ink',
                            unread > 0 ? 'font-bold' : 'font-semibold',
                          )}
                        >
                          {buyerName}
                        </span>
                        <span className="text-[10px] text-muted shrink-0 tabular-nums">
                          {formatChatTime(c.lastMessageAt || c.createdAt, t)}
                        </span>
                      </div>
                      <p
                        className={cn(
                          'm-0 truncate text-xs',
                          unread > 0 ? 'font-semibold text-ink' : 'text-muted',
                        )}
                      >
                        {c.lastMessagePreview || t('messages.newInquiry')}
                      </p>
                    </div>

                    {/* Số tin chưa đọc */}
                    {unread > 0 && (
                      <span className="rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums shrink-0">
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* CỘT PHẢI: KHUNG XEM VÀ SOẠN TIN NHẮN (Ẩn trên điện thoại khi chưa chọn hội thoại) */}
        <main
          aria-label={t('messages.threadAria')}
          className={cn(
            'flex-1 flex flex-col bg-surface min-w-0',
            !activeId ? 'hidden md:flex' : 'flex',
          )}
        >
          {activeConversation ? (
            <>
              {/* Header của hội thoại */}
              <div className="border-b border-line px-4 py-2.5 flex items-center justify-between bg-surface shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* Nút quay lại trên mobile */}
                  <button
                    type="button"
                    onClick={handleBack}
                    className="md:hidden rounded p-1 text-muted hover:bg-canvas hover:text-ink cursor-pointer"
                    aria-label={t('messages.backAria')}
                  >
                    <Icon name="arrow_back" className="text-[20px]" />
                  </button>

                  <div className="size-9 rounded-full bg-line/80 flex items-center justify-center text-xs font-bold text-ink shrink-0">
                    {initialsOf(activeConversation.buyer?.fullName || t('messages.customerFallback'))}
                  </div>

                  <div className="min-w-0">
                    <p className="m-0 truncate text-sm font-semibold text-ink">
                      {activeConversation.buyer?.fullName || t('messages.customerFallback')}
                    </p>
                    <p className="m-0 text-[11px] text-muted flex items-center gap-1">
                      {customerTyping ? (
                        <span className="text-action font-medium animate-pulse">{t('messages.typing')}</span>
                      ) : (
                        <span>{t('messages.customerOnNexus')}</span>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Danh sách tin nhắn */}
              <div
                ref={messagesContainerRef}
                className="flex-1 overflow-y-auto p-4 space-y-3 bg-canvas/40"
              >
                {/* Nút tải thêm tin nhắn cũ */}
                {nextCursor && (
                  <div className="text-center py-1">
                    <button
                      type="button"
                      onClick={handleLoadOlder}
                      disabled={loadingOlder}
                      className="text-xs text-action hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      {loadingOlder ? t('messages.loadingOlder') : t('messages.loadOlder')}
                    </button>
                  </div>
                )}

                {loadingMessages ? (
                  <div className="flex flex-col items-center justify-center p-12 text-center text-muted text-xs gap-2">
                    <Icon name="progress_activity" className="text-xl animate-spin text-action" />
                    <span>{t('messages.loadingMessages')}</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center text-muted p-8">
                    <Icon name="forum" className="text-3xl mb-2 text-muted/60" />
                    <p className="m-0 text-sm font-medium">{t('messages.emptyThreadTitle')}</p>
                    <p className="m-0 text-xs">{t('messages.emptyThreadDesc')}</p>
                  </div>
                ) : (
                  messages.map((m, idx) => {
                    const isMe = m.senderRole === 'SELLER'
                    const showDateHeader =
                      idx === 0 ||
                      groupDateLabel(m.createdAt, t) !== groupDateLabel(messages[idx - 1].createdAt, t)

                    return (
                      <div key={m.id || m.clientMessageId}>
                        {showDateHeader && (
                          <div className="flex justify-center my-3">
                            <span className="rounded bg-line/60 px-2 py-0.5 text-[10px] font-medium text-muted">
                              {groupDateLabel(m.createdAt, t)}
                            </span>
                          </div>
                        )}

                        <div
                          className={cn(
                            'flex flex-col max-w-[85%] sm:max-w-[70%]',
                            isMe ? 'ml-auto items-end' : 'mr-auto items-start',
                          )}
                        >
                          {/* 1. Tin nhắn chữ */}
                          {m.type === 'TEXT' && (
                            <div
                              className={cn(
                                'rounded px-3 py-2 text-xs break-words whitespace-pre-wrap leading-relaxed',
                                isMe ? 'bg-action text-white' : 'bg-surface border border-line text-ink',
                              )}
                            >
                              {m.text}
                            </div>
                          )}

                          {/* 2. Tin nhắn ảnh */}
                          {m.type === 'IMAGE' && m.attachment && (
                            <div className="relative group">
                              <img
                                src={m.attachment.url}
                                alt={t('messages.sharedPhotoAlt')}
                                onClick={() => setLightboxUrl(m.attachment.url)}
                                className="max-h-56 max-w-full rounded border border-line object-cover cursor-pointer hover:opacity-90 transition-opacity"
                              />
                            </div>
                          )}

                          {/* 3. Thẻ sản phẩm */}
                          {m.type === 'PRODUCT' && m.context && (
                            <Link
                              to={ROUTES.product(m.context.productSlug)}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-2.5 rounded border border-line bg-surface p-2.5 text-xs text-ink no-underline hover:border-action transition-colors w-64 max-w-full shadow-xs"
                            >
                              {m.context.imageUrl && (
                                <img
                                  src={m.context.imageUrl}
                                  alt=""
                                  className="size-12 rounded object-cover border border-line shrink-0"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="m-0 truncate font-semibold">{m.context.name}</p>
                                <p className="m-0 text-price font-bold mt-0.5 tabular-nums">
                                  {formatMoney(m.context.minPrice)}
                                </p>
                              </div>
                            </Link>
                          )}

                          {/* 4. Thẻ đơn hàng */}
                          {m.type === 'ORDER' && m.context && (
                            <Link
                              to={ROUTES.sellerOrder(m.context.orderNumber)}
                              className="flex flex-col gap-1 rounded border border-line bg-surface p-2.5 text-xs text-ink no-underline hover:border-action transition-colors w-64 max-w-full shadow-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-action">
                                  #{m.context.orderNumber}
                                </span>
                                <span className="rounded bg-line/60 px-1.5 py-0.5 text-[10px] font-semibold">
                                  {m.context.status}
                                </span>
                              </div>
                              <p className="m-0 text-muted text-[11px]">
                                {t('messages.totalLabel')}{' '}
                                <strong className="text-ink">
                                  {formatMoney(m.context.totalAmount)}
                                </strong>
                              </p>
                            </Link>
                          )}

                          {/* Thời gian & Trạng thái đã đọc */}
                          <div
                            className={cn(
                              'flex items-center gap-1 mt-1 text-[10px] text-muted tabular-nums',
                              isMe ? 'justify-end' : 'justify-start',
                            )}
                          >
                            <span>
                              {new Date(m.createdAt).toLocaleTimeString(currentIntlLocale(), {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isMe && (
                              <span className="text-[10px]">
                                {m.readAt ? (
                                  <span className="text-action">· {t('messages.seen')}</span>
                                ) : (
                                  <span>· {t('messages.sent')}</span>
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
                {/* Khách đang soạn: bong bóng 3 chấm cuối khung, giống khung chat của người mua */}
                {customerTyping && (
                  <div
                    className="mr-auto flex w-fit items-center gap-1 rounded border border-line bg-surface px-3 py-2"
                    aria-label={t('messages.isTypingAria', { name: activeConversation.buyer?.fullName || t('messages.customerFallback') })}
                  >
                    {[0, 150, 300].map((delay) => (
                      <span
                        key={delay}
                        className="size-1.5 animate-bounce rounded-full bg-muted"
                        style={{ animationDelay: `${delay}ms` }}
                      />
                    ))}
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Ô soạn tin nhắn */}
              <div
                className="border-t border-line bg-surface p-3 shrink-0"
                onDrop={handleDrop}
                onDragOver={handleDragOver}
              >
                {/* Xem trước ảnh đính kèm trước khi gửi */}
                {imagePreview && (
                  <div className="relative mb-2 inline-block">
                    <img
                      src={imagePreview.previewUrl}
                      alt={t('messages.attachedPreviewAlt')}
                      className="size-16 rounded border border-line object-cover"
                    />
                    <button
                      type="button"
                      onClick={clearImage}
                      aria-label={t('messages.removePhotoAria')}
                      className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-ink text-white hover:bg-black cursor-pointer border-0"
                    >
                      <Icon name="close" className="text-[13px]" />
                    </button>
                  </div>
                )}

                {isShopDisabled ? (
                  <div className="rounded border border-destructive/30 bg-destructive/5 p-3 text-center text-xs text-destructive">
                    {t('messages.shopDisabledNotice', { status: shopStatusText })}
                  </div>
                ) : (
                  <div className="flex items-end gap-2">
                    <button
                      type="button"
                      onClick={pickImage}
                      disabled={uploadingImage || sending}
                      title={t('messages.attachPhoto')}
                      aria-label={t('messages.attachPhoto')}
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded text-muted hover:bg-canvas hover:text-ink disabled:opacity-50 cursor-pointer border-0"
                    >
                      <Icon
                        name={uploadingImage ? 'progress_activity' : 'add_photo_alternate'}
                        className={cn('text-[20px]', uploadingImage && 'animate-spin')}
                      />
                    </button>

                    <textarea
                      value={draft}
                      onChange={(e) => handleTextChange(e.target.value.slice(0, 4000))}
                      onKeyDown={handleKeyDown}
                      onPaste={handlePaste}
                      rows={1}
                      placeholder={t('messages.placeholder')}
                      aria-label={t('messages.inputAria')}
                      className="max-h-28 min-h-9 flex-1 resize-none rounded border border-line bg-canvas px-3 py-2 text-xs text-ink outline-none [field-sizing:content] focus:border-action"
                    />

                    <button
                      type="button"
                      onClick={() => void handleSendMessage()}
                      disabled={(!draft.trim() && !imagePreview) || sending || uploadingImage}
                      aria-label={t('messages.sendAria')}
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded bg-action text-white hover:bg-action/90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer border-0"
                    >
                      <Icon name="send" className="text-[18px]" />
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted">
              <Icon name="forum" className="text-4xl text-muted/50 mb-3" />
              <h2 className="m-0 text-base font-bold text-ink">{t('messages.selectTitle')}</h2>
              <p className="m-0 text-xs text-muted max-w-sm mt-1">{t('messages.selectDesc')}</p>
            </div>
          )}
        </main>
      </div>

      {/* Lightbox phóng to ảnh khi bấm xem */}
      <ImageLightbox
        src={lightboxUrl || ''}
        open={Boolean(lightboxUrl)}
        onOpenChange={(open) => !open && setLightboxUrl(null)}
      />
    </div>
  )
}
