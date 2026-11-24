import { useTranslation } from 'react-i18next'
import { Fragment, useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { shopsApi } from '@/api'
import CountdownChip from '@/components/auction/CountdownChip'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import type { AiChatEntry } from '@/contexts/ChatContext'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useChat } from '@/hooks/useChat'
import { useChatImageUpload } from '@/hooks/useChatImageUpload'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { Resources } from '@/locales/en'
import type { AiAction, AiAuctionCard, AiProductCard } from '@/types'
import { isAuctionPagePath, resolveAiNavigateTarget, searchPathOf } from '@/utils/aiLinks'
import { currentIntlLocale, formatMoney } from '@/utils/format'
import { chatErrorText } from '@/utils/chatErrors'
import { isCheckoutPath } from './paths'

// Câu hỏi gợi ý: chat.json → ai.starters (gửi đúng câu theo ngôn ngữ đang chọn)
type StarterKey = keyof Resources['chat']['ai']['starters']
const STARTERS: StarterKey[] = ['bestSellers', 'lipstick', 'earphones']
const AUCTION_STARTERS: StarterKey[] = ['liveAuctions', 'timeLeft', 'minBid']
const MAX_LENGTH = 1000

// Cache shopSlug -> shopId (UUID) để tránh gọi lại GET /shops/:slug khi chuyển sang chat với cùng 1 shop
const shopIdCache = new Map<string, string>()

// In đậm **...** trong 1 dòng, không dùng HTML thô
function inline(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    )
}

// Markdown đơn giản của câu trả lời AI: đoạn văn, gạch đầu dòng "- ", in đậm
function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let bullets: string[] = []
  const flush = () => {
    if (!bullets.length) return
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="m-0 list-disc pl-5">
        {bullets.map((b, i) => (
          <li key={i}>{inline(b)}</li>
        ))}
      </ul>,
    )
    bullets = []
  }
  text.split('\n').forEach((line) => {
    const trimmed = line.trim()
    if (/^[-*] /.test(trimmed)) return void bullets.push(trimmed.slice(2))
    flush()
    if (trimmed)
      blocks.push(
        <p key={`p-${blocks.length}`} className="m-0">
          {inline(trimmed)}
        </p>,
      )
  })
  flush()
  return <div className="flex flex-col gap-1.5">{blocks}</div>
}

function ProductCard({
  product,
  onOpen,
  onImageLoad,
}: {
  product: AiProductCard
  onOpen: () => void
  onImageLoad?: () => void
}) {
  const { t } = useTranslation('chat')
  return (
    <Link
      to={ROUTES.product(product.slug)}
      onClick={onOpen}
      className="flex w-[148px] shrink-0 flex-col overflow-hidden rounded border border-line bg-surface text-ink no-underline hover:border-action"
    >
      {product.imageUrl ? (
        <img
          src={product.imageUrl}
          alt=""
          className="aspect-square w-full object-cover"
          loading="lazy"
          onLoad={onImageLoad}
        />
      ) : (
        <span className="flex aspect-square w-full items-center justify-center bg-canvas">
          <Icon name="image" className="text-[28px] text-muted" />
        </span>
      )}
      <span className="flex flex-1 flex-col gap-0.5 p-2">
        <span className="line-clamp-2 text-xs font-semibold">{product.name}</span>
        {/* BE có thể không có giá (sản phẩm hết SKU đang bán): hiện câu thay vì 0₫ */}
        {product.minPrice !== null ? (
          <span className="text-sm font-bold text-danger tabular-nums">{formatMoney(product.minPrice)}</span>
        ) : (
          <span className="text-xs text-muted">{t('ai.seePrice')}</span>
        )}
        {product.minPrice !== null && product.originalPrice !== null && product.originalPrice > product.minPrice && (
          <span className="text-[11px] text-muted line-through tabular-nums">{formatMoney(product.originalPrice)}</span>
        )}
        {product.unitsSold !== null && (
          <span className="mt-auto text-[11px] text-muted tabular-nums">
            {t('ai.sold', { amount: product.unitsSold.toLocaleString(currentIntlLocale()) })}
          </span>
        )}
      </span>
    </Link>
  )
}

function AuctionStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('chat')
  const norm = status.toUpperCase()
  if (norm === 'LIVE') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-danger/10 px-1.5 py-0.5 text-[10px] font-bold text-danger">
        <span className="size-1.5 rounded-full bg-danger animate-pulse" />
        {t('ai.live')}
      </span>
    )
  }
  if (norm === 'SCHEDULED' || norm === 'UPCOMING') {
    return (
      <span className="inline-flex items-center rounded bg-amber/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-ink">
        {t('ai.upcoming')}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded bg-line px-1.5 py-0.5 text-[10px] font-semibold text-muted">
      {norm === 'SETTLED' ? t('ai.settled') : norm === 'CANCELLED' ? t('ai.cancelled') : t('ai.ended')}
    </span>
  )
}

function AuctionCard({
  auction,
  onOpen,
  onImageLoad,
}: {
  auction: AiAuctionCard
  onOpen: () => void
  onImageLoad?: () => void
}) {
  const { t } = useTranslation('chat')
  const norm = auction.status.toUpperCase()
  const isLive = norm === 'LIVE'
  const isUpcoming = norm === 'SCHEDULED' || norm === 'UPCOMING'
  const target = ROUTES.auction(auction.code || auction.id)

  return (
    <Link
      to={target}
      onClick={onOpen}
      className="flex w-[168px] shrink-0 flex-col overflow-hidden rounded border border-line bg-surface text-ink no-underline hover:border-action"
    >
      <span className="relative block aspect-square w-full bg-canvas">
        {auction.imageUrl ? (
          <img
            src={auction.imageUrl}
            alt=""
            className="size-full object-cover"
            loading="lazy"
            onLoad={onImageLoad}
          />
        ) : (
          <span className="flex size-full items-center justify-center">
            <Icon name="gavel" className="text-[28px] text-muted" />
          </span>
        )}
        <span className="absolute top-1.5 left-1.5">
          <AuctionStatusBadge status={auction.status} />
        </span>
        {auction.has3dModel && (
          <span
            title={t('ai.has3d')}
            className="absolute top-1.5 right-1.5 inline-flex items-center rounded bg-surface/90 px-1 py-0.5 text-[10px] font-semibold text-action shadow-2xs"
          >
            3D
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-2">
        <span className="line-clamp-2 text-xs font-semibold">{auction.title}</span>
        <span className="text-sm font-bold text-danger tabular-nums">{formatMoney(auction.currentPrice)}</span>
        {isUpcoming && auction.startTime && (
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <span>{t('ai.startsIn')}</span>
            <CountdownChip endTime={auction.startTime} short size="sm" endedLabel={t('ai.starting')} />
          </span>
        )}
        {isLive && (
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <span>{t('ai.endsIn')}</span>
            <CountdownChip endTime={auction.endTime} short size="sm" />
          </span>
        )}
        <span className="mt-auto pt-1 text-xs font-semibold text-action">{t('ai.viewAuction')}</span>
      </span>
    </Link>
  )
}

// Tab "Assistant" (FE-C2, plan chatbox v2 mục 4.5–4.6): hỏi bằng chữ hoặc ảnh (ảnh cần đăng nhập), thẻ sản phẩm,
// chip gợi ý, action của AI. NAVIGATE chỉ tự chuyển trang khi KHÔNG ở Checkout / Thanh toán; điện thoại thì đóng widget
// để thấy trang vừa mở. Lịch sử nằm trong ChatProvider nên đổi trang không mất.
export default function AiChatTab() {
  const { t } = useTranslation('chat')
  const { aiEntries, aiSending, sendAiMessage, resetAi, closeWidget, openShopChat } = useChat()
  const { user } = useAuth()
  const { openModal } = useAuthModal()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isPhone = useMediaQuery('(max-width: 639px)')
  const [draft, setDraft] = useState('')
  const {
    pick: pickUploadImage,
    preview: image,
    uploading,
    clear: clearImage,
    handlePaste,
    handleDrop,
    handleDragOver,
  } = useChatImageUpload('ai')
  const listRef = useRef<HTMLDivElement>(null)
  // Action đã chạy rồi. Tab này mount lại mỗi lần mở widget / quay lại tab Assistant / F5 (lịch sử được khôi phục),
  // nên coi mọi câu trả lời đã có lúc mount là đã xử lý: không tự chuyển trang hay nhảy sang tab Shop lần nữa
  const handled = useRef(new Set(aiEntries.map((entry) => entry.id)))

  const last = aiEntries.at(-1)

  // Tin mới → cuộn xuống cuối
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [aiEntries.length, aiSending])

  // Tự cuộn khi ảnh tải xong nếu người dùng đang ở gần cuối danh sách (cách đáy khoảng 120px)
  const scrollIfNearBottom = () => {
    const el = listRef.current
    if (!el) return
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    if (distanceToBottom <= 120) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    }
  }

  const leaveForPage = useCallback(() => {
    if (isPhone) closeWidget()
  }, [isPhone, closeWidget])

  const runAction = useCallback(
    async (action: AiAction) => {
      if (action.type === 'NAVIGATE') {
        const target = resolveAiNavigateTarget(action)
        if (!target) return
        navigate(target.path)
        leaveForPage()
      } else if (action.type === 'OPEN_SEARCH') {
        navigate(searchPathOf(action.url))
        leaveForPage()
      } else if (action.type === 'HANDOFF_TO_SHOP') {
        try {
          let shopId = shopIdCache.get(action.shopSlug)
          if (!shopId) {
            const shop = await shopsApi.getShop(action.shopSlug)
            shopId = shop.id
            shopIdCache.set(action.shopSlug, shopId)
          }
          await openShopChat({ shopId, productSlug: action.productSlug })
        } catch (error) {
          showToast({ type: 'error', title: t('ai.shopChatFailed'), message: chatErrorText(error) })
        }
      }
    },
    [navigate, leaveForPage, openShopChat, showToast, t],
  )

  // AI yêu cầu điều hướng / chuyển tab: thực hiện 1 lần cho câu trả lời mới nhất (dùng chung handled)
  // - NAVIGATE: chuyển trang 1 lần (trừ khi đang Checkout; hỗ trợ cả /products/:slug và /auctions/:idOrCode)
  // - HANDOFF_TO_SHOP: tự mở tab Shop messages 1 lần khi đã đăng nhập (khách chưa đăng nhập thì giữ nút Ask the shop)
  useEffect(() => {
    const action = last?.reply?.action
    if (!last || !action || handled.current.has(last.id)) return

    if (action.type === 'NAVIGATE') {
      handled.current.add(last.id)
      if (isCheckoutPath(pathname)) return
      const target = resolveAiNavigateTarget(action)
      if (!target) return
      navigate(target.path)
      if (isPhone) closeWidget()
    } else if (action.type === 'HANDOFF_TO_SHOP') {
      if (!user) return
      handled.current.add(last.id)
      void runAction(action)
    }
  }, [last, pathname, navigate, isPhone, closeWidget, user, runAction])

  const send = (text: string) => {
    const message = text.trim().slice(0, MAX_LENGTH)
    if ((!message && !image) || aiSending || uploading) return
    const attached = image ? { url: image.url, key: image.key, previewUrl: image.previewUrl } : undefined
    void sendAiMessage(message, attached)
    setDraft('')
    clearImage()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send(draft)
    }
  }

  const pickImage = () => {
    if (!user) return openModal('login', { redirectTo: pathname })
    pickUploadImage()
  }

  const renderEntry = (entry: AiChatEntry) => {
    if (entry.role === 'user') {
      return (
        <div key={entry.id} className="flex flex-col items-end gap-1">
          {entry.imageUrl && (
            <img
              src={entry.imageUrl}
              alt={t('ai.yourPhoto')}
              className="max-h-40 rounded border border-line object-cover"
              onLoad={scrollIfNearBottom}
            />
          )}
          {entry.text && (
            <p className="m-0 max-w-[85%] rounded bg-action px-3 py-2 text-sm break-words whitespace-pre-wrap text-white">
              {entry.text}
            </p>
          )}
        </div>
      )
    }
    if (entry.error) {
      const question =
        [...aiEntries].reverse().find((e) => e.role === 'user' && e.createdAt <= entry.createdAt)?.text ?? ''
      return (
        <div
          key={entry.id}
          className="flex max-w-[90%] flex-col gap-2 rounded border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-ink"
        >
          <p className="m-0">{entry.error}</p>
          {question && (
            <Link
              to={`${ROUTES.search}?keyword=${encodeURIComponent(question)}`}
              onClick={leaveForPage}
              className="text-xs font-semibold text-action"
            >
              {t('ai.searchCatalog')}
            </Link>
          )}
        </div>
      )
    }
    const reply = entry.reply
    const action = reply?.action
    const navTarget = action?.type === 'NAVIGATE' ? resolveAiNavigateTarget(action) : null
    const isLast = entry.id === last?.id
    return (
      <div key={entry.id} className="flex flex-col gap-2">
        <div className="flex max-w-[90%] gap-2">
          <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-tint text-action">
            <Icon name="smart_toy" className="text-[16px]" />
          </span>
          <div className="rounded bg-canvas px-3 py-2 text-sm text-ink">
            <Markdown text={entry.text} />
          </div>
        </div>
        {reply && reply.products.length > 0 && (
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
            {reply.products.map((product) => (
              <ProductCard
                key={product.slug}
                product={product}
                onOpen={leaveForPage}
                onImageLoad={scrollIfNearBottom}
              />
            ))}
          </div>
        )}
        {reply && reply.auctions && reply.auctions.length > 0 && (
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
            {reply.auctions.map((auction) => (
              <AuctionCard
                key={auction.id}
                auction={auction}
                onOpen={leaveForPage}
                onImageLoad={scrollIfNearBottom}
              />
            ))}
          </div>
        )}
        {action?.type === 'NAVIGATE' && navTarget && isCheckoutPath(pathname) && (
          <ActionButton
            icon="open_in_new"
            label={navTarget.kind === 'auction' ? t('ai.openAuction') : t('ai.openProduct')}
            onClick={() => void runAction(action)}
          />
        )}
        {action?.type === 'OPEN_SEARCH' && (
          <ActionButton icon="search" label={t('ai.seeAll')} onClick={() => void runAction(action)} />
        )}
        {action?.type === 'HANDOFF_TO_SHOP' && (
          <ActionButton icon="storefront" label={t('ai.askShop')} onClick={() => void runAction(action)} />
        )}
        {isLast && !aiSending && reply && reply.suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {reply.suggestions.map((s) => (
              <Chip key={s} label={s} onClick={() => send(s)} />
            ))}
          </div>
        )}
      </div>
    )
  }

  const starters = isAuctionPagePath(pathname) ? AUCTION_STARTERS : STARTERS

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3" aria-live="polite">
        {aiEntries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-tint text-action">
              <Icon name="smart_toy" className="text-[26px]" />
            </span>
            <p className="m-0 text-sm font-semibold text-ink">{t('ai.hello')}</p>
            <p className="m-0 text-xs text-muted">
              {isAuctionPagePath(pathname)
                ? t('ai.helloAuction')
                : t('ai.helloShop')}
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {starters.map((key) => {
                const s = t(`ai.starters.${key}`)
                return <Chip key={key} label={s} onClick={() => send(s)} />
              })}
            </div>
          </div>
        ) : (
          aiEntries.map(renderEntry)
        )}
        {aiSending && (
          <div className="flex items-center gap-2 text-xs text-muted" role="status">
            <span className="inline-flex gap-1" aria-hidden="true">
              <span className="size-1.5 animate-bounce rounded-full bg-muted" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted [animation-delay:120ms]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted [animation-delay:240ms]" />
            </span>
            {t('ai.thinking')}
          </div>
        )}
      </div>

      <div className="border-t border-line p-2">
        {image && (
          <div className="relative mb-2 inline-block">
            <img
              src={image.previewUrl}
              alt={t('ai.selectedPhoto')}
              className="h-16 w-16 rounded border border-line object-cover"
            />
            <button
              type="button"
              onClick={clearImage}
              aria-label={t('ai.removePhoto')}
              className="absolute -top-2 -right-2 inline-flex size-5 cursor-pointer items-center justify-center rounded-full border-0 bg-ink text-white"
            >
              <Icon name="close" className="text-[14px]" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-1.5" onDrop={handleDrop} onDragOver={handleDragOver}>
          <button
            type="button"
            onClick={pickImage}
            disabled={uploading || aiSending}
            aria-label={user ? t('ai.photoSearch') : t('ai.photoSearchLogin')}
            className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-muted hover:bg-canvas hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon
              name={uploading ? 'progress_activity' : 'add_photo_alternate'}
              className={cn('text-[20px]', uploading && 'animate-spin')}
            />
          </button>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX_LENGTH))}
            onKeyDown={onKeyDown}
            onPaste={handlePaste}
            rows={1}
            placeholder={t('ai.placeholder')}
            aria-label={t('ai.inputLabel')}
            className="max-h-28 min-h-9 flex-1 resize-none rounded border border-input bg-surface px-3 py-2 text-sm text-ink outline-none [field-sizing:content] focus-visible:border-action"
          />
          <button
            type="button"
            onClick={() => send(draft)}
            disabled={(!draft.trim() && !image) || aiSending || uploading}
            aria-label={t('ai.send')}
            className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-action text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="send" className="text-[18px]" />
          </button>
        </div>
        {aiEntries.length > 0 && (
          <button
            type="button"
            onClick={resetAi}
            className="mt-1 cursor-pointer border-0 bg-transparent p-0 text-[11px] text-muted hover:text-action"
          >
            {t('ai.newChat')}
          </button>
        )}
      </div>
    </div>
  )
}

function Chip({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-ink hover:border-action hover:text-action"
    >
      {label}
    </button>
  )
}

function ActionButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-action hover:text-action"
    >
      <Icon name={icon} className="text-[16px]" />
      {label}
    </button>
  )
}
