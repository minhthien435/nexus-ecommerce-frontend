import { useTranslation } from 'react-i18next'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { chatApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useChat } from '@/hooks/useChat'
import { useChatImageUpload } from '@/hooks/useChatImageUpload'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { ChatConversation, ChatMessage } from '@/types'
import { chatRoleOf } from '@/utils/chat'
import { chatErrorText } from '@/utils/chatErrors'
import i18n from '@/i18n'
import { currentIntlLocale, formatMoney } from '@/utils/format'
import ImageLightbox from './ImageLightbox'

const MAX_TEXT = 4000
const TYPING_IDLE_MS = 2000

const shopNameOf = (c: ChatConversation | undefined) => c?.shop?.name || i18n.t('shop.shop', { ns: 'chat' })
// Chữ ở hàm ngoài component (giờ, nhãn ngày, xem trước tin nhắn): chat.json → shop.*
const tc = (key: 'justNow' | 'today' | 'yesterday' | 'photo') => i18n.t(`shop.${key}`, { ns: 'chat' })
// Giờ / ngày: 'en' giữ kiểu en-GB (24 giờ, "16 Nov") như trước, 'vi' theo vi-VN
const dateLocale = () => (currentIntlLocale() === 'vi-VN' ? 'vi-VN' : 'en-GB')

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

const sameDay = (a: Date, b: Date) =>
  a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()

function listTime(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  const now = new Date()
  const mins = Math.floor((now.getTime() - date.getTime()) / 60_000)
  if (mins < 1) return tc('justNow')
  if (mins < 60) return i18n.t('shop.minutes', { ns: 'chat', count: mins })
  if (sameDay(date, now)) return date.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay(date, yesterday)) return tc('yesterday')
  return date.toLocaleDateString(dateLocale(), { day: '2-digit', month: 'short' })
}

function dayLabel(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  if (sameDay(date, now)) return tc('today')
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay(date, yesterday)) return tc('yesterday')
  return date.toLocaleDateString(dateLocale(), { day: '2-digit', month: 'short', year: 'numeric' })
}

function previewOf(message: ChatMessage): string {
  if (message.type === 'TEXT') return message.text
  if (message.type === 'IMAGE') return tc('photo')
  if (message.type === 'PRODUCT') return i18n.t('shop.productPreview', { ns: 'chat', name: message.context.name })
  return i18n.t('shop.orderPreview', { ns: 'chat', number: message.context.orderNumber })
}

const byLatest = (a: ChatConversation, b: ChatConversation) =>
  new Date(b.lastMessageAt || b.createdAt).getTime() - new Date(a.lastMessageAt || a.createdAt).getTime()

function ShopAvatar({ conversation, size = 'md' }: { conversation?: ChatConversation; size?: 'sm' | 'md' }) {
  const name = shopNameOf(conversation)
  const logo = conversation?.shop?.logoUrl
  const box = size === 'sm' ? 'size-8 text-[11px]' : 'size-10 text-xs'
  if (logo) return <img src={logo} alt="" className={cn('shrink-0 rounded-full border border-line object-cover', box)} />
  return (
    <span
      aria-hidden="true"
      className={cn('flex shrink-0 items-center justify-center rounded-full bg-brand/10 font-bold text-action', box)}
    >
      {initialsOf(name)}
    </span>
  )
}

// Tab "Shop messages" trong widget chat (FE-C4): danh sách hội thoại của người mua + khung chat với shop.
// Dữ liệu qua chatApi, realtime qua useChat() (message:new / message:read / typing). Mock: shop tự trả lời sau ~2 giây.
export default function ShopChatTab() {
  const { t } = useTranslation('chat')
  const { canChat } = useChat()
  const { openModal } = useAuthModal()
  const { pathname } = useLocation()

  if (!canChat) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Icon name="storefront" className="text-4xl text-muted/60" />
        <p className="m-0 text-sm font-semibold text-ink">{t('shop.signInTitle')}</p>
        <p className="m-0 text-xs text-muted">{t('shop.signInText')}</p>
        <button
          type="button"
          onClick={() => openModal('login', { redirectTo: pathname })}
          className="cursor-pointer rounded border-0 bg-action px-4 py-2 text-xs font-semibold text-white hover:bg-action/90"
        >
          {t('shop.signIn')}
        </button>
      </div>
    )
  }

  return <ConversationsView />
}

// Giữ danh sách hội thoại ở cùng 1 chỗ để quay lại từ khung chat không phải tải lại lâu
function ConversationsView() {
  const { t } = useTranslation('chat')
  const { user } = useAuth()
  const { activeConversationId, setActiveConversationId, subscribe } = useChat()
  const userId = user?.id ?? null
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    chatApi
      .listConversations()
      .then((list) => {
        if (!active) return
        // Widget là chỗ của người mua: chỉ hội thoại mình là người mua (seller xem ở /seller/messages).
        // BE 8f1c2d9 bỏ buyerId khỏi danh sách: vai trò đọc qua chatRoleOf
        setConversations(list.filter((c) => chatRoleOf(c) === 'BUYER').sort(byLatest))
        setLoadError(false)
        setLoaded(true)
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error('[chat] Could not load conversations', error)
        setLoadError(true)
        setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [userId, reloadKey])

  // Tin mới: đưa hội thoại lên đầu, cập nhật tin cuối + số chưa đọc
  useEffect(() => {
    return subscribe('message:new', (message) => {
      setConversations((prev) => {
        const index = prev.findIndex((c) => c.id === message.conversationId)
        if (index === -1) {
          setReloadKey((k) => k + 1)
          return prev
        }
        const isOpen = message.conversationId === activeConversationId
        const target: ChatConversation = {
          ...prev[index],
          lastMessageAt: message.createdAt,
          lastMessagePreview: previewOf(message),
          myUnreadCount: isOpen || message.senderId === userId ? 0 : prev[index].myUnreadCount + 1,
        }
        return [target, ...prev.filter((_, i) => i !== index)]
      })
    })
  }, [subscribe, activeConversationId, userId])

  const activeConversation = conversations.find((c) => c.id === activeConversationId)

  const onSent = useCallback((message: ChatMessage) => {
    setConversations((prev) => {
      const index = prev.findIndex((c) => c.id === message.conversationId)
      if (index === -1) return prev
      const target = { ...prev[index], lastMessageAt: message.createdAt, lastMessagePreview: previewOf(message), myUnreadCount: 0 }
      return [target, ...prev.filter((_, i) => i !== index)]
    })
  }, [])

  if (activeConversationId) {
    return (
      <ChatThread
        key={activeConversationId}
        conversationId={activeConversationId}
        conversation={activeConversation}
        onBack={() => setActiveConversationId(null)}
        onSent={onSent}
      />
    )
  }

  if (!loaded) {
    return (
      <div className="flex flex-1 flex-col gap-1 p-2" aria-busy="true" aria-label={t('shop.loadingConversations')}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 rounded p-2">
            <span className="size-10 shrink-0 animate-pulse rounded-full bg-line" />
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="h-3 w-1/2 animate-pulse rounded bg-line" />
              <span className="h-3 w-4/5 animate-pulse rounded bg-line/70" />
            </span>
          </div>
        ))}
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <Icon name="cloud_off" className="text-4xl text-muted/60" />
        <p className="m-0 text-sm text-muted">{t('shop.loadFailed')}</p>
        <button
          type="button"
          onClick={() => {
            setLoaded(false)
            setReloadKey((k) => k + 1)
          }}
          className="cursor-pointer rounded border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-action"
        >
          {t('actions.retry', { ns: 'common' })}
        </button>
      </div>
    )
  }

  if (conversations.length === 0) {
    return (
      <EmptyState
        icon="forum"
        title={t('shop.emptyTitle')}
        description={t('shop.emptyText')}
        className="flex-1 border-0"
      />
    )
  }

  return (
    <ul className="m-0 flex min-h-0 flex-1 list-none flex-col overflow-y-auto p-1" aria-label={t('shop.conversationsLabel')}>
      {conversations.map((c) => {
        const unread = c.myUnreadCount
        return (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => setActiveConversationId(c.id)}
              className="flex w-full cursor-pointer items-center gap-3 rounded border-0 bg-transparent p-2 text-left hover:bg-canvas"
            >
              <ShopAvatar conversation={c} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center justify-between gap-2">
                  <span className={cn('truncate text-sm text-ink', unread > 0 ? 'font-bold' : 'font-semibold')}>
                    {shopNameOf(c)}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted tabular-nums">{listTime(c.lastMessageAt)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className={cn('truncate text-xs', unread > 0 ? 'font-semibold text-ink' : 'text-muted')}>
                    {c.lastMessagePreview || t('shop.sayHello')}
                  </span>
                  {unread > 0 && (
                    <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white tabular-nums">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

interface ChatThreadProps {
  conversationId: string
  conversation?: ChatConversation
  onBack: () => void
  onSent: (message: ChatMessage) => void
}

function ChatThread({ conversationId, conversation, onBack, onSent }: ChatThreadProps) {
  const { t } = useTranslation('chat')
  const { user } = useAuth()
  const { showToast } = useToast()
  const { subscribe, markRead, sendTyping, connected } = useChat()
  const userId = user?.id ?? null

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [shopTyping, setShopTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  const {
    pick: pickImage,
    preview: imagePreview,
    uploading: uploadingImage,
    clear: clearImage,
    handlePaste,
    handleDrop,
    handleDragOver,
  } = useChatImageUpload('chat')

  const listRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const typingSent = useRef(false)
  const skipAutoScroll = useRef(false)

  // Tải tin mới nhất rồi đánh dấu đã đọc
  useEffect(() => {
    let active = true
    chatApi
      .getMessages(conversationId)
      .then((page) => {
        if (!active) return
        setMessages([...page.items].reverse())
        setNextCursor(page.nextCursor)
        setLoaded(true)
        void markRead(conversationId)
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error('[chat] Could not load messages', error)
        setLoadError(true)
        setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [conversationId, markRead])

  // Realtime: tin mới, đã xem, đang soạn
  useEffect(() => {
    const offNew = subscribe('message:new', (message) => {
      if (message.conversationId !== conversationId) return
      setMessages((prev) =>
        prev.some((m) => m.id === message.id || m.clientMessageId === message.clientMessageId) ? prev : [...prev, message],
      )
      if (message.senderId !== userId) {
        setShopTyping(false)
        void markRead(conversationId)
      }
    })
    const offRead = subscribe('message:read', (event) => {
      // BE báo "đã đọc" cho cả chính mình (đồng bộ nhiều tab): chỉ shop đọc mới làm tin của mình thành Seen
      if (event.conversationId !== conversationId || event.userId === userId) return
      setMessages((prev) => prev.map((m) => (m.senderId === userId && !m.readAt ? { ...m, readAt: event.readAt } : m)))
    })
    const offTyping = subscribe('typing', (event) => {
      if (event.conversationId === conversationId && event.userId !== userId) setShopTyping(event.isTyping)
    })
    return () => {
      offNew()
      offRead()
      offTyping()
    }
  }, [subscribe, markRead, conversationId, userId])

  // Rời khung chat: báo ngừng soạn
  useEffect(
    () => () => {
      if (typingTimer.current) clearTimeout(typingTimer.current)
      if (typingSent.current) sendTyping(conversationId, false)
    },
    [conversationId, sendTyping],
  )

  // Có tin mới / shop đang soạn: cuộn xuống cuối (trừ khi vừa tải thêm tin cũ)
  useEffect(() => {
    if (skipAutoScroll.current) {
      skipAutoScroll.current = false
      return
    }
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages, shopTyping, loaded])

  const loadOlder = async () => {
    if (!nextCursor || loadingOlder) return
    const box = listRef.current
    const prevHeight = box?.scrollHeight ?? 0
    setLoadingOlder(true)
    try {
      const page = await chatApi.getMessages(conversationId, nextCursor)
      skipAutoScroll.current = true
      setMessages((prev) => [...[...page.items].reverse(), ...prev])
      setNextCursor(page.nextCursor)
      requestAnimationFrame(() => {
        if (box) box.scrollTop += box.scrollHeight - prevHeight
      })
    } catch (error) {
      console.error('[chat] Could not load older messages', error)
      showToast({ type: 'error', title: t('shop.olderFailed'), message: chatErrorText(error) })
    } finally {
      setLoadingOlder(false)
    }
  }

  const stopTyping = () => {
    if (typingTimer.current) clearTimeout(typingTimer.current)
    if (typingSent.current) {
      typingSent.current = false
      sendTyping(conversationId, false)
    }
  }

  const onDraftChange = (value: string) => {
    setDraft(value.slice(0, MAX_TEXT))
    if (!value.trim()) return stopTyping()
    if (!typingSent.current) {
      typingSent.current = true
      sendTyping(conversationId, true)
    }
    if (typingTimer.current) clearTimeout(typingTimer.current)
    typingTimer.current = setTimeout(stopTyping, TYPING_IDLE_MS)
  }

  const append = (message: ChatMessage) => {
    setMessages((prev) =>
      prev.some((m) => m.id === message.id || m.clientMessageId === message.clientMessageId) ? prev : [...prev, message],
    )
    onSent(message)
  }

  const send = async () => {
    const text = draft.trim()
    if ((!text && !imagePreview) || sending || uploadingImage) return
    setSending(true)
    stopTyping()
    const image = imagePreview
    try {
      if (image) {
        const { message } = await chatApi.sendMessage(conversationId, {
          clientMessageId: crypto.randomUUID(),
          type: 'IMAGE',
          image: { url: image.url, key: image.key, size: image.size, mimeType: image.mimeType },
        })
        clearImage()
        append(message)
      }
      if (text) {
        const { message } = await chatApi.sendMessage(conversationId, {
          clientMessageId: crypto.randomUUID(),
          type: 'TEXT',
          text,
        })
        setDraft('')
        append(message)
      }
    } catch (error) {
      console.error('[chat] Send failed', error)
      showToast({ type: 'error', title: t('shop.notSent'), message: chatErrorText(error) })
    } finally {
      setSending(false)
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void send()
    }
  }

  const name = shopNameOf(conversation)
  const lastMine = [...messages].reverse().find((m) => m.senderId === userId)
  const canSend = (draft.trim().length > 0 || Boolean(imagePreview)) && !sending && !uploadingImage

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-2 py-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('shop.back')}
          className="flex size-8 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-muted hover:bg-canvas hover:text-ink"
        >
          <Icon name="arrow_back" className="text-[20px]" />
        </button>
        <ShopAvatar conversation={conversation} size="sm" />
        <div className="min-w-0 flex-1">
          {conversation?.shop?.slug ? (
            <Link
              to={ROUTES.shop(conversation.shop.slug)}
              className="block truncate text-sm font-semibold text-ink no-underline hover:text-action"
            >
              {name}
            </Link>
          ) : (
            <p className="m-0 truncate text-sm font-semibold text-ink">{name}</p>
          )}
          <p className="m-0 text-[11px] text-muted">
            {shopTyping ? (
              <span className="text-action">{t('shop.typing')}</span>
            ) : connected ? (
              t('shop.usuallyReplies')
            ) : (
              t('shop.reconnecting')
            )}
          </p>
        </div>
      </div>

      {/* Tin nhắn */}
      <div
        ref={listRef}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-canvas/50 p-3"
        aria-live="polite"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        {nextCursor && loaded && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => void loadOlder()}
              disabled={loadingOlder}
              className="cursor-pointer border-0 bg-transparent text-xs font-medium text-action hover:underline disabled:opacity-50"
            >
              {loadingOlder ? t('actions.loading', { ns: 'common' }) : t('shop.loadOlder')}
            </button>
          </div>
        )}

        {!loaded ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-xs text-muted" aria-busy="true">
            <Icon name="progress_activity" className="animate-spin text-[18px] text-action" />
            {t('shop.loadingMessages')}
          </div>
        ) : loadError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-xs text-muted">
            <Icon name="cloud_off" className="text-3xl text-muted/60" />
            {t('shop.threadFailed')}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center text-muted">
            <Icon name="waving_hand" className="text-3xl text-muted/60" />
            <p className="m-0 text-sm font-medium">{t('shop.startTitle')}</p>
            <p className="m-0 text-xs">{t('shop.startText', { name })}</p>
          </div>
        ) : (
          messages.map((m, i) => {
            const mine = m.senderId === userId
            const showDay = i === 0 || dayLabel(m.createdAt) !== dayLabel(messages[i - 1].createdAt)
            return (
              <div key={m.id || m.clientMessageId} className="flex flex-col">
                {showDay && (
                  <span className="mx-auto my-2 rounded bg-line/60 px-2 py-0.5 text-[10px] font-medium text-muted">
                    {dayLabel(m.createdAt)}
                  </span>
                )}
                <div className={cn('flex max-w-[85%] flex-col gap-0.5', mine ? 'ml-auto items-end' : 'mr-auto items-start')}>
                  <MessageBody message={m} mine={mine} onOpenImage={setLightboxUrl} />
                  <span className="flex items-center gap-1 text-[10px] text-muted tabular-nums">
                    {new Date(m.createdAt).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })}
                    {mine && m.id === lastMine?.id && (
                      <Icon
                        name={m.readAt ? 'done_all' : 'check'}
                        className={cn('text-[13px]', m.readAt && 'text-action')}
                        label={m.readAt ? t('shop.seen') : t('shop.sent')}
                      />
                    )}
                  </span>
                </div>
              </div>
            )
          })
        )}

        {shopTyping && (
          <div className="mr-auto flex items-center gap-1 rounded border border-line bg-surface px-3 py-2" aria-label={t('shop.isTyping', { name })}>
            {[0, 150, 300].map((delay) => (
              <span
                key={delay}
                className="size-1.5 animate-bounce rounded-full bg-muted"
                style={{ animationDelay: `${delay}ms` }}
              />
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Ô soạn tin */}
      <div className="shrink-0 border-t border-line bg-surface p-2" onDrop={handleDrop} onDragOver={handleDragOver}>
        {imagePreview && (
          <div className="relative mb-2 inline-block">
            <img src={imagePreview.previewUrl} alt={t('shop.photoToSend')} className="size-16 rounded border border-line object-cover" />
            <button
              type="button"
              onClick={clearImage}
              aria-label={t('shop.removePhoto')}
              className="absolute -top-2 -right-2 flex size-5 cursor-pointer items-center justify-center rounded-full border-0 bg-ink text-white"
            >
              <Icon name="close" className="text-[13px]" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-1.5">
          <button
            type="button"
            onClick={pickImage}
            disabled={uploadingImage || sending}
            aria-label={t('shop.attachPhoto')}
            title={t('shop.attachPhoto')}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
          >
            <Icon
              name={uploadingImage ? 'progress_activity' : 'add_photo_alternate'}
              className={cn('text-[20px]', uploadingImage && 'animate-spin')}
            />
          </button>
          <textarea
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={handlePaste}
            rows={1}
            disabled={!loaded || loadError}
            placeholder={t('shop.placeholder')}
            aria-label={t('shop.inputLabel')}
            className="max-h-28 min-h-9 flex-1 resize-none rounded border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none [field-sizing:content] focus:border-action disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={!canSend}
            aria-label={t('shop.send')}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-action text-white hover:bg-action/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name={sending ? 'progress_activity' : 'send'} className={cn('text-[18px]', sending && 'animate-spin')} />
          </button>
        </div>
      </div>

      <ImageLightbox src={lightboxUrl ?? ''} open={Boolean(lightboxUrl)} onOpenChange={(open) => !open && setLightboxUrl(null)} />
    </div>
  )
}

function MessageBody({
  message: m,
  mine,
  onOpenImage,
}: {
  message: ChatMessage
  mine: boolean
  onOpenImage: (url: string) => void
}) {
  const { t } = useTranslation('chat')
  if (m.type === 'TEXT') {
    return (
      <div
        className={cn(
          'rounded px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap',
          mine ? 'bg-action text-white' : 'border border-line bg-surface text-ink',
        )}
      >
        {m.text}
      </div>
    )
  }
  if (m.type === 'IMAGE') {
    return (
      <button
        type="button"
        onClick={() => onOpenImage(m.attachment.url)}
        aria-label={t('shop.viewPhoto')}
        className="cursor-zoom-in border-0 bg-transparent p-0"
      >
        <img src={m.attachment.url} alt={t('shop.sharedPhoto')} className="max-h-48 max-w-full rounded border border-line object-cover" />
      </button>
    )
  }
  if (m.type === 'PRODUCT') {
    return (
      <Link
        to={ROUTES.product(m.context.productSlug)}
        className="flex w-60 max-w-full items-center gap-2.5 rounded border border-line bg-surface p-2 text-ink no-underline hover:border-action"
      >
        {m.context.imageUrl ? (
          <img src={m.context.imageUrl} alt="" className="size-12 shrink-0 rounded border border-line object-cover" />
        ) : (
          <span className="flex size-12 shrink-0 items-center justify-center rounded bg-canvas">
            <Icon name="inventory_2" className="text-muted" />
          </span>
        )}
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-xs font-semibold">{m.context.name}</span>
          {m.context.minPrice !== null && (
            <span className="text-xs font-bold text-price tabular-nums">{formatMoney(m.context.minPrice)}</span>
          )}
        </span>
      </Link>
    )
  }
  return (
    <Link
      to={ROUTES.account.order(m.context.orderNumber)}
      className="flex w-60 max-w-full flex-col gap-1 rounded border border-line bg-surface p-2 text-xs text-ink no-underline hover:border-action"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 font-semibold">
          <Icon name="receipt_long" className="text-[16px] text-action" />
          {m.context.orderNumber}
        </span>
        <span className="rounded bg-line/60 px-1.5 py-0.5 text-[10px] font-semibold">
          {m.context.status.replace(/_/g, ' ')}
        </span>
      </span>
      <span className="text-muted">
        {t('shop.total')} <strong className="text-ink tabular-nums">{formatMoney(m.context.totalAmount)}</strong>
      </span>
    </Link>
  )
}
