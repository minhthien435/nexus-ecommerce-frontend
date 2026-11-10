import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import Icon from '@/components/common/Icon'
import type { ChatTab } from '@/contexts/ChatContext'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useChat } from '@/hooks/useChat'
import { cn } from '@/lib/utils'
import AiChatTab from './AiChatTab'
import { isCheckoutPath } from './paths'
import ShopChatTab from './ShopChatTab'

const TABS: { id: ChatTab; label: string; icon: string }[] = [
  { id: 'ai', label: 'Assistant', icon: 'smart_toy' },
  { id: 'shop', label: 'Shop messages', icon: 'storefront' },
]

// Widget chat góc phải (FE-C1, plan chatbox v2 mục 6.1): nút tròn có badge + cửa sổ 2 tab.
// Desktop 380 × 560px; điện thoại mở toàn màn hình, nút tròn nằm trên thanh tab dưới.
// Ẩn với tài khoản Staff / Admin và ở trang Checkout / Thanh toán. Trạng thái nằm trong ChatProvider nên đổi trang không mất.
export default function ChatWidget() {
  const { widgetEnabled, canChat, isOpen, openWidget, closeWidget, toggleWidget, tab, setTab, unreadTotal } = useChat()
  const { openModal } = useAuthModal()
  const { pathname } = useLocation()
  const panelRef = useRef<HTMLDivElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const hidden = !widgetEnabled || isCheckoutPath(pathname)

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
          aria-label="Chat"
          tabIndex={-1}
          className="fixed z-40 flex flex-col overflow-hidden border border-line bg-surface shadow-xl outline-none max-sm:inset-0 sm:right-4 sm:bottom-[88px] sm:h-[560px] sm:max-h-[calc(100dvh-112px)] sm:w-[380px] sm:rounded"
        >
          <div className="flex items-center gap-1 border-b border-line bg-surface px-2 pt-2">
            <div role="tablist" aria-label="Chat type" className="flex flex-1 gap-1">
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
                    {item.label}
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
              aria-label="Close chat"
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
                <p className="m-0 text-sm text-ink">Log in to chat with shops about products and your orders.</p>
                <button
                  type="button"
                  onClick={() => openModal('login', { redirectTo: pathname })}
                  className="cursor-pointer rounded border-0 bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action/90"
                >
                  Log in
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <button
        ref={launcherRef}
        type="button"
        onClick={() => (isOpen ? toggleWidget() : openWidget())}
        aria-label={unreadTotal > 0 ? `Chat, ${unreadTotal} unread` : 'Chat'}
        aria-expanded={isOpen}
        className={cn(
          'fixed right-4 bottom-4 z-40 inline-flex size-14 cursor-pointer items-center justify-center rounded-full border-0 bg-action text-white shadow-lg transition-transform hover:scale-105 max-sm:bottom-[76px]',
          isOpen && 'max-sm:hidden',
        )}
      >
        <Icon name={isOpen ? 'close' : 'chat'} className="text-[26px]" />
        {!isOpen && unreadTotal > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] rounded-full bg-danger px-1.5 text-center text-[11px] leading-5 font-bold text-white tabular-nums">
            {badge}
          </span>
        )}
      </button>
    </>
  )
}
