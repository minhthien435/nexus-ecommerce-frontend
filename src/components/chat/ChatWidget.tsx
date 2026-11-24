import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import Icon from '@/components/common/Icon'
import type { ChatTab } from '@/contexts/ChatContext'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useChat } from '@/hooks/useChat'
import { cn } from '@/lib/utils'
import AiChatTab from './AiChatTab'
import { isCheckoutPath } from './paths'
import ShopChatTab from './ShopChatTab'

const TABS: { id: ChatTab; label: 'tabAssistant' | 'tabShop'; icon: string }[] = [
  { id: 'ai', label: 'tabAssistant', icon: 'smart_toy' },
  { id: 'shop', label: 'tabShop', icon: 'storefront' },
]

// Lời chào cạnh nút chat: hiện 1 lần mỗi tab trình duyệt, sau khi vào trang một lúc, tự ẩn sau một lúc
const NUDGE_SEEN_KEY = 'nexus:chat-nudge-seen'
const NUDGE_DELAY_MS = 2500
const NUDGE_DURATION_MS = 12000
const nudgeSeen = () => {
  try {
    return sessionStorage.getItem(NUDGE_SEEN_KEY) === '1'
  } catch {
    return false
  }
}
const markNudgeSeen = () => {
  try {
    sessionStorage.setItem(NUDGE_SEEN_KEY, '1')
  } catch {
    // Bị chặn bộ nhớ: lần sau có thể hiện lại, không sao
  }
}

// Widget chat góc phải (FE-C1, plan chatbox v2 mục 6.1): nút tròn có badge + cửa sổ 2 tab.
// Desktop 380 × 560px; điện thoại mở toàn màn hình, nút tròn nằm trên thanh tab dưới.
// Ẩn với tài khoản Staff / Admin và ở trang Checkout / Thanh toán. Trạng thái nằm trong ChatProvider nên đổi trang không mất.
export default function ChatWidget() {
  const { t } = useTranslation('chat')
  const { widgetEnabled, canChat, isOpen, openWidget, closeWidget, toggleWidget, tab, setTab, unreadTotal } = useChat()
  const { openModal } = useAuthModal()
  const { pathname } = useLocation()
  const panelRef = useRef<HTMLDivElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const hidden = !widgetEnabled || isCheckoutPath(pathname)
  const [nudge, setNudge] = useState(false)

  // Lời chào: chỉ khi widget đang đóng và chưa chào trong tab này. Mở widget / bấm X / hết giờ đều coi như đã thấy
  const nudgeReady = !hidden && !isOpen
  useEffect(() => {
    if (!nudgeReady || nudgeSeen()) return
    const show = window.setTimeout(() => setNudge(true), NUDGE_DELAY_MS)
    const hide = window.setTimeout(() => {
      setNudge(false)
      markNudgeSeen()
    }, NUDGE_DELAY_MS + NUDGE_DURATION_MS)
    return () => {
      window.clearTimeout(show)
      window.clearTimeout(hide)
    }
  }, [nudgeReady])

  // Mở widget bằng cách khác (nút Messages trên Header, nút Chat with shop…) cũng coi như đã thấy lời chào
  if (isOpen && nudge) setNudge(false)
  useEffect(() => {
    if (isOpen) markNudgeSeen()
  }, [isOpen])

  const dismissNudge = () => {
    setNudge(false)
    markNudgeSeen()
  }
  const openFromNudge = () => {
    dismissNudge()
    openWidget(unreadTotal > 0 ? 'shop' : 'ai')
  }

  // Mở: đưa focus vào cửa sổ; Esc đóng và trả focus về nút tròn
  useEffect(() => {
    if (!isOpen || hidden) return
    panelRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      closeWidget()
      launcherRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, hidden, closeWidget])

  if (hidden) return null

  const badge = unreadTotal > 99 ? '99+' : String(unreadTotal)

  return (
    <>
      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={t('widget.label')}
          tabIndex={-1}
          className="fixed z-40 flex flex-col overflow-hidden border border-line bg-surface shadow-xl outline-none max-sm:inset-0 sm:right-4 sm:bottom-[88px] sm:h-[560px] sm:max-h-[calc(100dvh-112px)] sm:w-[380px] sm:rounded"
        >
          <div className="flex items-center gap-1 border-b border-line bg-surface px-2 pt-2">
            <div role="tablist" aria-label={t('widget.tabsLabel')} className="flex flex-1 gap-1">
              {TABS.map((item) => {
                const active = item.id === tab
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={cn(
                      '-mb-px inline-flex cursor-pointer items-center gap-1.5 border-0 border-b-2 bg-transparent px-2.5 py-2 text-sm font-semibold',
                      active ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
                    )}
                  >
                    <Icon name={item.icon} className="text-[18px]" />
                    {t(`widget.${item.label}`)}
                    {item.id === 'shop' && unreadTotal > 0 && (
                      <span className="min-w-[18px] rounded bg-danger px-1 text-center text-[11px] leading-[18px] font-bold text-white tabular-nums">
                        {badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              onClick={closeWidget}
              aria-label={t('widget.close')}
              className="mb-1 inline-flex size-9 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-muted hover:bg-canvas hover:text-ink"
            >
              <Icon name="close" className="text-[20px]" />
            </button>
          </div>

          <div role="tabpanel" className="flex min-h-0 flex-1 flex-col">
            {tab === 'ai' ? (
              <AiChatTab />
            ) : canChat ? (
              <ShopChatTab />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                <Icon name="storefront" className="text-[40px] text-muted" />
                <p className="m-0 text-sm text-ink">{t('widget.loginText')}</p>
                <button
                  type="button"
                  onClick={() => openModal('login', { redirectTo: pathname })}
                  className="cursor-pointer rounded border-0 bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action/90"
                >
                  {t('widget.logIn')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lời chào: có tin chưa đọc thì mời xem tin của shop, không thì giới thiệu trợ lý AI */}
      {nudge && !isOpen && (
        <div
          role="status"
          className="fixed right-4 bottom-[88px] z-40 flex w-[260px] max-w-[calc(100vw-32px)] items-start gap-2 rounded border border-line bg-surface p-3 shadow-lg transition-[opacity,translate] duration-300 starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none max-sm:bottom-[148px]"
        >
          <button
            type="button"
            onClick={openFromNudge}
            className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 border-0 bg-transparent p-0 text-left"
          >
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-tint text-action">
              <Icon name={unreadTotal > 0 ? 'storefront' : 'smart_toy'} className="text-[18px]" />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-sm font-semibold text-ink">
                {unreadTotal > 0
                  ? t('widget.nudgeUnread', { count: unreadTotal })
                  : t('widget.nudgeHello')}
              </span>
              <span className="text-xs text-muted">
                {unreadTotal > 0 ? t('widget.nudgeUnreadText') : t('widget.nudgeHelloText')}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={dismissNudge}
            aria-label={t('widget.dismiss')}
            className="-mt-1 -mr-1 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-muted hover:bg-canvas hover:text-ink"
          >
            <Icon name="close" className="text-[16px]" />
          </button>
          {/* Mũi nhọn chỉ xuống nút chat */}
          <span
            aria-hidden="true"
            className="absolute right-6 -bottom-1.5 size-3 rotate-45 border-r border-b border-line bg-surface"
          />
        </div>
      )}

      <button
        ref={launcherRef}
        type="button"
        onClick={() => {
          dismissNudge()
          if (isOpen) toggleWidget()
          else openWidget()
        }}
        aria-label={unreadTotal > 0 ? t('widget.launcherUnread', { count: unreadTotal }) : t('widget.launcher')}
        aria-expanded={isOpen}
        className={cn(
          'group fixed right-4 bottom-4 z-40 inline-flex size-14 cursor-pointer items-center justify-center rounded-full border-0 bg-action text-white shadow-lg transition-transform hover:scale-105 max-sm:bottom-[76px]',
          isOpen && 'max-sm:hidden',
        )}
      >
        <Icon name={isOpen ? 'close' : 'chat'} className="text-[26px]" />
        {!isOpen && unreadTotal > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] rounded-full bg-danger px-1.5 text-center text-[11px] leading-5 font-bold text-white tabular-nums">
            {badge}
          </span>
        )}
        {/* Chú thích khi rê chuột (máy tính), ẩn khi đang có lời chào */}
        {!isOpen && !nudge && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-[calc(100%+8px)] rounded bg-ink px-2 py-1 text-xs font-medium whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 max-sm:hidden"
          >
            {t('widget.tooltip')}
          </span>
        )}
      </button>
    </>
  )
}
