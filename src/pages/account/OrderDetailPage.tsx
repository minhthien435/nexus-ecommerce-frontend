import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { MessageSquarePlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { coinApi, disputesApi, isApiError, isSampleData, ordersApi, paymentsApi, toApiError } from '@/api'
import Breadcrumb from '@/components/common/Breadcrumb'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import ImageDropzone from '@/components/common/ImageDropzone'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import { OrderItemRow, OrderStatusPill, PaymentHoldBanner, PayNowButton } from '@/components/orders/OrderParts'
import ShipmentCard from '@/components/orders/ShipmentCard'
import WriteReviewDialog from '@/components/review/WriteReviewDialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { DISPUTE_WINDOW_HOURS } from '@/constants/business'
import { formatOrderDate } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { DISPUTE_DESCRIPTION_MAX, DISPUTE_DESCRIPTION_MIN, DISPUTE_REASONS, DISPUTE_STATUS, REFUND_STATUS } from '@/constants/support'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useCart } from '@/hooks/useCart'
import { useChat } from '@/hooks/useChat'
import { useShippingAddressText } from '@/hooks/useShippingAddressText'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type {
  BuyerOrderDispute,
  BuyerOrderRefund,
  CoinWallet,
  CreatedDispute,
  DisputeReason,
  Order,
  OrderItem,
  OrderStatus,
  OrderStatusChange,
  RefundAccountResult,
} from '@/types'
import { resolveOrderShopId } from '@/utils/chat'
import { applyCoinDiscount, formatCoins, lockedCoins, maxRedeemableCoins } from '@/utils/coin'
import { canReviewOrderItem } from '@/utils/review'
import { hasPayosOrderLink, rememberPayosOrder } from '@/utils/payosReturn'
import {
  describeRefundAccount,
  forgetRefundAccount,
  loadRefundAccount,
  saveRefundAccount,
} from '@/utils/refundAccountMemory'
import { chatErrorText } from '@/utils/chatErrors'
import { formatMoney } from '@/utils/format'
import { shipmentOf } from '@/utils/shipment'

const MAX_EVIDENCE_IMAGES = 5

type RefundApiErrorCode =
  | 'REFUND_NOT_FOUND'
  | 'REFUND_ALREADY_COMPLETED'
  | 'REFUND_REJECTED'
  | 'REFUND_STATUS_INVALID'

const REFUND_ERROR_CODES = new Set<string>([
  'REFUND_NOT_FOUND',
  'REFUND_ALREADY_COMPLETED',
  'REFUND_REJECTED',
  'REFUND_STATUS_INVALID',
])

const isRefundErrorCode = (code: string): code is RefundApiErrorCode => REFUND_ERROR_CODES.has(code)

function getDisputeWindowState(order: Order): {
  deliveredAt: string | null
  withinWindow: boolean
  hoursLeft: number
} {
  if (order.status !== 'DELIVERED') {
    return { deliveredAt: null, withinWindow: false, hoursLeft: 0 }
  }
  const deliveredAt = order.history.findLast((h) => h.status === 'DELIVERED')?.changedAt ?? order.createdAt
  const deadlineMs = Date.parse(deliveredAt) + DISPUTE_WINDOW_HOURS * 3_600_000
  const remainingMs = deadlineMs - Date.now()
  if (Number.isNaN(remainingMs) || remainingMs <= 0) {
    return { deliveredAt, withinWindow: false, hoursLeft: 0 }
  }
  return {
    deliveredAt,
    withinWindow: true,
    hoursLeft: Math.max(1, Math.ceil(remainingMs / 3_600_000)),
  }
}

// /account/orders/:id (FE-304, FE-04a, FE-05): chi tiết đơn, lộ trình vận đơn 5 bước, huỷ khi chưa thanh toán,
// và gửi khiếu nại / trả hàng trong vòng 72 giờ kể từ lúc DELIVERED.
export default function OrderDetailPage() {
  const { t } = useTranslation('orders')
  // :id là mã đơn (ORD-…) hoặc id cũ: BE nhận cả hai
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { refresh: refreshCart } = useCart()
  const order = useAsync(() => ordersApi.getOrder(id), [id])
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [confirmComplete, setConfirmComplete] = useState(false)
  const [disputeOpen, setDisputeOpen] = useState(false)
  const [reviewingItem, setReviewingItem] = useState<OrderItem | null>(null)
  const [fetchedDispute, setFetchedDispute] = useState<{ orderId: string; dispute: BuyerOrderDispute | null } | null>(null)
  const [windowExpiredOrders, setWindowExpiredOrders] = useState<Record<string, boolean>>({})

  const rawUseCoinsParam = searchParams.get('useCoins')
  const initialUseCoins = rawUseCoinsParam != null && Number(rawUseCoinsParam) > 0 ? Math.floor(Number(rawUseCoinsParam)) : null
  const [coinToggleOverride, setCoinToggleOverride] = useState<boolean | null>(null)
  const [requestedCoins, setRequestedCoins] = useState<number | null>(initialUseCoins)
  const [lockedByServer, setLockedByServer] = useState(false)
  const [creatingPayosLink, setCreatingPayosLink] = useState(false)

  const cancel = async () => {
    const current = order.data
    if (!current) return
    try {
      const updated = await ordersApi.cancelOrder(current.id)
      void refreshCart()
      // BE không trả đơn mới: tự đổi trạng thái và thêm 1 dòng lịch sử, không GET lại
      const change: OrderStatusChange = { status: 'CANCELLED', previousStatus: current.status, reason: 'CANCELLED_BY_BUYER', changedAt: new Date().toISOString() }
      order.setData(() => updated ?? { ...current, status: 'CANCELLED', holdExpiresAt: null, history: [...current.history, change] })
      showToast({ type: 'success', title: t('list.toastCancelledTitle'), message: t('list.orderCode', { code: current.orderCode }) })
    } catch (e) {
      showToast({ type: 'error', title: t('list.toastCancelFailedTitle'), message: toApiError(e).message })
      throw e
    }
  }

  const complete = async () => {
    const current = order.data
    if (!current) return
    try {
      // BE completeOrder chỉ nhận UUID order.id, không nhận orderCode
      const res = await ordersApi.completeOrder(current.id)
      const at = res?.updatedAt || new Date().toISOString()
      const change: OrderStatusChange = {
        status: 'COMPLETED',
        previousStatus: current.status,
        reason: 'Buyer confirmed receipt',
        changedAt: at,
      }
      order.setData(() => ({
        ...current,
        status: 'COMPLETED',
        history: [...current.history, change],
      }))
      showToast({
        type: 'success',
        title: t('detail.toasts.completedTitle'),
        message: t('detail.toasts.completedMessage', { code: current.orderCode }),
      })
    } catch (e) {
      const apiErr = toApiError(e)
      if (apiErr.errorCode === 'ORDER_HAS_DISPUTE' || apiErr.statusCode === 409) {
        showToast({
          type: 'error',
          title: t('detail.toasts.cannotCompleteTitle'),
          message: t('detail.toasts.cannotCompleteDispute'),
        })
      } else {
        showToast({
          type: 'error',
          title: t('detail.toasts.completeFailedTitle'),
          message: apiErr.message,
        })
      }
      throw e
    }
  }

  const data = order.data
  const orderId = data?.id
  const orderStatus = data?.status
  const isPendingAuction = Boolean(
    data &&
      data.status === 'PENDING_PAYMENT' &&
      data.paymentMethod !== 'COD' &&
      (data.source === 'AUCTION' || Boolean(data.auctionId)),
  )
  const walletQuery = useAsync<CoinWallet | null>(
    () => (isPendingAuction ? coinApi.getWallet() : Promise.resolve(null)),
    [isPendingAuction],
  )
  const wallet = walletQuery.data ?? null
  const existingDiscount = data?.discountAmount ?? data?.coinDiscountAmount ?? 0
  const isCoinLocked = Boolean(data && (lockedByServer || existingDiscount > 0 || hasPayosOrderLink(data.id)))
  const useCoinsEnabled = !isCoinLocked && (coinToggleOverride ?? (initialUseCoins != null && initialUseCoins > 0))
  const availableBalance = wallet?.availableBalance ?? 0
  const maxAuctionCoins = useMemo(() => {
    if (!data || !isPendingAuction || isCoinLocked) return 0
    return maxRedeemableCoins({
      subtotal: data.subtotal,
      total: data.totalAmount,
      availableBalance,
      policy: wallet ?? undefined,
    })
  }, [data, isPendingAuction, isCoinLocked, availableBalance, wallet])
  const coinSummary = useMemo(() => {
    if (!data || !isPendingAuction || isCoinLocked) {
      const amount = data?.payableAmount ?? data?.totalAmount ?? 0
      return { maxCoins: 0, useCoins: 0, coinDiscountAmount: existingDiscount, payableAmount: amount }
    }
    return applyCoinDiscount({
      subtotal: data.subtotal,
      shippingFee: data.shippingFee,
      total: data.totalAmount,
      requestedCoins: useCoinsEnabled ? (requestedCoins ?? maxAuctionCoins) : 0,
      availableBalance,
      policy: wallet ?? undefined,
    })
  }, [data, isPendingAuction, isCoinLocked, existingDiscount, useCoinsEnabled, requestedCoins, maxAuctionCoins, availableBalance, wallet])

  const handleToggleAuctionCoins = (enabled: boolean) => {
    setCoinToggleOverride(enabled)
    setRequestedCoins(enabled ? maxAuctionCoins : 0)
  }

  const handleChangeAuctionCoins = (coins: number) => {
    setRequestedCoins(coins)
    if (!useCoinsEnabled && coins > 0) setCoinToggleOverride(true)
  }

  const handleAuctionPayNow = async () => {
    if (!data || creatingPayosLink) return
    setCreatingPayosLink(true)
    try {
      const link = await paymentsApi.createPayosLink({
        orderId: data.id,
        useCoins: !isCoinLocked && coinSummary.useCoins > 0 ? coinSummary.useCoins : undefined,
      })
      rememberPayosOrder(link.orderCode, data.id)
      const appliedDiscount = link.coinDiscountAmount ?? 0
      const nextPayable = link.payableAmount ?? link.amount
      order.setData((prev) =>
        prev
          ? {
              ...prev,
              discountAmount: appliedDiscount,
              coinDiscountAmount: appliedDiscount,
              totalAmount: nextPayable,
              payableAmount: nextPayable,
            }
          : prev,
      )
      navigate(`${ROUTES.checkoutPayment}?orderId=${encodeURIComponent(data.id)}`)
    } catch (err) {
      const apiErr = toApiError(err)
      if (apiErr.errorCode === 'COIN_SELECTION_LOCKED') {
        setLockedByServer(true)
        void order.reload()
      } else if (apiErr.errorCode === 'COIN_INSUFFICIENT_BALANCE' || apiErr.errorCode === 'COIN_DISCOUNT_LIMIT_EXCEEDED') {
        void walletQuery.reload()
      }
      showToast({
        type: 'error',
        title: t('detail.toasts.payosFailedTitle'),
        message: apiErr.message,
      })
    } finally {
      setCreatingPayosLink(false)
    }
  }
  const isDeliveredOrPast = Boolean(
    orderStatus === 'DELIVERED' ||
    orderStatus === 'COMPLETED' ||
    orderStatus === 'REFUNDED' ||
    data?.history.some((h) => h.status === 'DELIVERED')
  )

  useEffect(() => {
    if (!orderId || !isDeliveredOrPast) return

    let cancelled = false

    disputesApi
      .getOrderDispute(orderId)
      .then((dispute) => {
        if (!cancelled) setFetchedDispute({ orderId, dispute: dispute ?? null })
      })
      .catch((err) => {
        if (!cancelled) {
          console.warn('[dispute] Could not fetch order dispute:', err)
          setFetchedDispute({ orderId, dispute: null })
        }
      })

    return () => {
      cancelled = true
    }
  }, [orderId, isDeliveredOrPast])

  const disputeLoaded = !isDeliveredOrPast || fetchedDispute?.orderId === data?.id
  const activeDispute = fetchedDispute && data && fetchedDispute.orderId === data.id ? fetchedDispute.dispute : null
  const windowState = data ? getDisputeWindowState(data) : { deliveredAt: null, withinWindow: false, hoursLeft: 0 }
  const isExpired = Boolean(data && (windowExpiredOrders[data.id] || !windowState.withinWindow))
  const canDispute = Boolean(data && data.status === 'DELIVERED' && disputeLoaded && !activeDispute && !isExpired)
  const canComplete = Boolean(data && data.status === 'DELIVERED' && disputeLoaded && !activeDispute)
  const showRefundSection = Boolean(
    data &&
      (data.refund != null ||
        data.status === 'REFUND_REQUESTED' ||
        (data.status === 'CANCELLED' && data.history.some((h) => h.status === 'PAID'))),
  )

  const handleDisputeCreated = (created: CreatedDispute) => {
    setFetchedDispute({
      orderId: created.orderId,
      dispute: {
        id: created.id,
        orderId: created.orderId,
        orderNumber: created.orderNumber,
        reasonCategory: created.reasonCategory,
        evidenceDescription: created.evidenceDescription,
        evidenceImages: created.evidenceImages,
        status: created.status,
        staffDecisionNote: null,
        resolvedAt: null,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
    })
    setDisputeOpen(false)
  }

  const handleDisputeWindowExpired = (orderId: string) => {
    setWindowExpiredOrders((prev) => ({ ...prev, [orderId]: true }))
    setDisputeOpen(false)
  }

  const markItemReviewed = (orderItemId: string, reviewId: string) => {
    order.setData((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((item) => (item.id === orderItemId ? { ...item, reviewId } : item)),
          }
        : prev,
    )
  }

  const crumbs = [
    { label: t('nav.home', { ns: 'common' }), to: ROUTES.home },
    { label: t('breadcrumb.myAccount', { ns: 'account' }), to: ROUTES.account.profile },
    { label: t('list.breadcrumb'), to: ROUTES.account.orders },
    { label: data ? t('detail.orderTitle', { code: data.orderCode }) : t('detail.orderFallback') },
  ]

  if (order.error && isApiError(order.error) && order.error.statusCode === 404) {
    return (
      <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
        <Breadcrumb items={crumbs} />
        <EmptyState
          icon="receipt_long"
          title={t('detail.notFoundTitle')}
          description={t('detail.notFoundDesc')}
          action={
            <Button asChild>
              <Link to={ROUTES.account.orders}>{t('detail.backToOrders')}</Link>
            </Button>
          }
        />
      </main>
    )
  }

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb items={crumbs} />
      {isSampleData('orders') && <SampleDataNote subject="order" />}

      {order.error ? (
        <SectionError error={order.error} onRetry={order.reload} />
      ) : !data ? (
        <DetailSkeleton />
      ) : (
        <>
          <OrderHeader
            order={data}
            canDispute={canDispute}
            canComplete={canComplete}
            hoursLeft={windowState.hoursLeft}
            isPendingAuction={isPendingAuction}
            auctionPayableAmount={coinSummary.payableAmount}
            creatingPayosLink={creatingPayosLink}
            onAuctionPayNow={() => void handleAuctionPayNow()}
            onCancel={() => setConfirmCancel(true)}
            onOpenDispute={() => setDisputeOpen(true)}
            onOpenComplete={() => setConfirmComplete(true)}
          />
          {activeDispute && <DisputeStatusCard dispute={activeDispute} />}
          {showRefundSection && (
            <RefundAccountCard
              key={`${data.id}-${data.refund?.status ?? 'none'}`}
              order={data}
              onRefundUpdated={(nextRefund) =>
                order.setData((prev) => (prev ? { ...prev, refund: nextRefund } : prev))
              }
            />
          )}
          <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
            <StatusTimeline order={data} />
            <div className="flex min-w-0 flex-col gap-4">
              <ShippingCard order={data} />
              <ItemsCard order={data} onWriteReview={setReviewingItem} />
              <PriceCard
                order={data}
                isPendingAuction={isPendingAuction}
                wallet={wallet}
                walletLoading={walletQuery.loading}
                isCoinLocked={isCoinLocked}
                useCoinsEnabled={useCoinsEnabled}
                onToggleUseCoins={handleToggleAuctionCoins}
                selectedCoins={coinSummary.useCoins}
                maxCoins={coinSummary.maxCoins}
                onChangeCoins={handleChangeAuctionCoins}
                coinDiscountAmount={coinSummary.coinDiscountAmount}
                payableAmount={coinSummary.payableAmount}
                creatingPayosLink={creatingPayosLink}
                onAuctionPayNow={() => void handleAuctionPayNow()}
              />
              <DeliveryCard order={data} />
            </div>
          </div>

          <DisputeDialog
            order={data}
            open={disputeOpen}
            onOpenChange={setDisputeOpen}
            onCreated={handleDisputeCreated}
            onWindowExpired={() => handleDisputeWindowExpired(data.id)}
          />

          <WriteReviewDialog
            open={Boolean(reviewingItem)}
            onOpenChange={(next) => {
              if (!next) setReviewingItem(null)
            }}
            orderCode={data.orderCode}
            item={reviewingItem}
            onCreated={(created) => markItemReviewed(created.orderItemId, created.id)}
            onAlreadyReviewed={(orderItemId) => {
              markItemReviewed(orderItemId, 'already-reviewed')
              void order.reload()
            }}
          />
        </>
      )}

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t('list.confirmCancelTitle')}
        description={
          data
            ? t('list.confirmCancelDesc', { code: data.orderCode, amount: formatMoney(data.totalAmount) })
            : undefined
        }
        confirmLabel={t('detail.cancelOrder')}
        destructive
        onConfirm={cancel}
      />

      <ConfirmDialog
        open={confirmComplete}
        onOpenChange={setConfirmComplete}
        title={t('detail.confirmReceiptTitle')}
        description={data ? t('detail.confirmReceiptDesc', { code: data.orderCode }) : undefined}
        confirmLabel={t('detail.confirmReceipt')}
        onConfirm={complete}
      />
    </main>
  )
}

const CARD = 'rounded border border-line bg-surface'

function OrderHeader({
  order,
  canDispute,
  canComplete,
  hoursLeft,
  isPendingAuction,
  auctionPayableAmount,
  creatingPayosLink,
  onAuctionPayNow,
  onCancel,
  onOpenDispute,
  onOpenComplete,
}: {
  order: Order
  canDispute: boolean
  canComplete: boolean
  hoursLeft: number
  isPendingAuction: boolean
  auctionPayableAmount: number
  creatingPayosLink: boolean
  onAuctionPayNow: () => void
  onCancel: () => void
  onOpenDispute: () => void
  onOpenComplete: () => void
}) {
  const { t } = useTranslation('orders')
  const pending = order.status === 'PENDING_PAYMENT'
  const { user } = useAuth()
  const { openShopChat, widgetEnabled } = useChat()
  const { showToast } = useToast()
  const [openingChat, setOpeningChat] = useState(false)
  const isOwnOrder = Boolean(user && order.sellerId && order.sellerId === user.id)

  const handleChatWithShop = async () => {
    if (openingChat) return
    setOpeningChat(true)
    try {
      const shopId = await resolveOrderShopId(order)
      if (!shopId) {
        showToast({ type: 'error', title: t('list.toastChatFailedTitle'), message: t('list.toastShopUnavailable') })
        return
      }
      await openShopChat({ shopId, orderNumber: order.orderCode })
    } catch (error) {
      showToast({ type: 'error', title: t('list.toastChatFailedTitle'), message: chatErrorText(error) })
    } finally {
      setOpeningChat(false)
    }
  }

  return (
    <header className={cn(CARD, 'overflow-hidden')}>
      <div className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-6">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">{t('detail.orderTitle', { code: order.orderCode })}</h1>
            <OrderStatusPill status={order.status} />
          </div>
          <p className="m-0 text-[13px] text-muted">
            {t('detail.placed')} <span className="text-ink">{formatOrderDate(order.createdAt)}</span>
            {order.paymentMethod && (
              <>
                {' · '}{t('detail.payment')} <span className="text-ink">{t(`paymentMethod.${order.paymentMethod}`)}</span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canDispute && (
            <span className="text-xs text-muted tabular-nums">
              {t('detail.buyerProtection', { window: DISPUTE_WINDOW_HOURS, left: hoursLeft })}
            </span>
          )}
          {widgetEnabled && !isOwnOrder && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleChatWithShop()}
              disabled={openingChat}
              className="border-action text-action gap-1.5"
            >
              <Icon name="chat" className="text-[18px]" />
              {t('detail.chatWithShop')}
            </Button>
          )}
          {pending && (
            <>
              <Button variant="secondary" onClick={onCancel}>
                <Icon name="cancel" className="text-[18px]" />
                {t('detail.cancelOrder')}
              </Button>
              {order.paymentMethod !== 'COD' &&
                (isPendingAuction ? (
                  <Button size="default" disabled={creatingPayosLink} onClick={onAuctionPayNow}>
                    <Icon
                      name={creatingPayosLink ? 'progress_activity' : 'qr_code_2'}
                      className={cn('text-[18px]', creatingPayosLink && 'animate-spin')}
                    />
                    {creatingPayosLink
                      ? t('detail.preparingPayment')
                      : t('detail.payNowAmount', { amount: formatMoney(auctionPayableAmount) })}
                  </Button>
                ) : (
                  <PayNowButton order={order} size="default" />
                ))}
            </>
          )}
          {canDispute && (
            <Button variant="secondary" onClick={onOpenDispute} className="border-amber/50 text-ink hover:border-action hover:text-action">
              <Icon name="gavel" className="text-[18px] text-action" />
              {t('detail.returnDispute')}
            </Button>
          )}
          {canComplete && (
            <Button onClick={onOpenComplete} className="bg-action text-white hover:bg-action-hover">
              <Icon name="check_circle" className="text-[18px]" />
              {t('detail.confirmReceipt')}
            </Button>
          )}
        </div>
      </div>
      {pending && <PaymentHoldBanner holdExpiresAt={order.holdExpiresAt} className="border-t border-line" />}
    </header>
  )
}

function DisputeStatusCard({ dispute }: { dispute: BuyerOrderDispute }) {
  const { t } = useTranslation('orders')
  const badge = DISPUTE_STATUS[dispute.status]
  const statusLabel = t(`disputeStatus.${dispute.status}`)
  const isResolved = dispute.status !== 'PENDING_STAFF_REVIEW'
  return (
    <section aria-labelledby="dispute-status-title" className={cn(CARD, 'p-4 sm:p-6')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon name="gavel" className="text-[20px] text-action" />
          <h2 id="dispute-status-title" className="m-0 text-base font-semibold text-ink">
            {t('dispute.cardTitle')}
          </h2>
          <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', badge.pill)}>
            {statusLabel}
          </span>
        </div>
        <span className="text-xs text-muted tabular-nums">
          {t('dispute.submittedAt', { date: formatOrderDate(dispute.createdAt) })}
        </span>
      </div>

      {/* Support decision callout when resolved or notes provided */}
      {(isResolved || Boolean(dispute.staffDecisionNote)) && (
        <div
          className={cn(
            'mt-3.5 rounded border p-3.5 text-sm',
            dispute.status === 'ACCEPTED_REFUND'
              ? 'border-success/30 bg-success/5 text-ink'
              : dispute.status === 'REJECTED_PAY_SELLER'
                ? 'border-line bg-canvas/70 text-ink'
                : 'border-amber/30 bg-amber/5 text-ink'
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-ink">
              <Icon
                name={
                  dispute.status === 'ACCEPTED_REFUND'
                    ? 'check_circle'
                    : dispute.status === 'REJECTED_PAY_SELLER'
                      ? 'cancel'
                      : 'info'
                }
                className={cn(
                  'text-[18px]',
                  dispute.status === 'ACCEPTED_REFUND'
                    ? 'text-success'
                    : dispute.status === 'REJECTED_PAY_SELLER'
                      ? 'text-muted'
                      : 'text-amber'
                )}
              />
              {t('dispute.supportDecision', { decision: statusLabel })}
            </span>
            {dispute.resolvedAt && (
              <span className="text-xs text-muted tabular-nums">
                {t('dispute.resolvedAt', { date: formatOrderDate(dispute.resolvedAt) })}
              </span>
            )}
          </div>
          {dispute.staffDecisionNote && (
            <p className="mt-2 mb-0 whitespace-pre-line text-sm text-ink">{dispute.staffDecisionNote}</p>
          )}
        </div>
      )}

      <div className="mt-3 grid gap-2 text-sm">
        <p className="m-0">
          <span className="text-muted">{t('dispute.reasonLabel')}</span>
          <span className="font-semibold text-ink">{t(`disputeReasons.${dispute.reasonCategory}`)}</span>
        </p>
        <p className="m-0 whitespace-pre-line text-ink">{dispute.evidenceDescription}</p>
        {dispute.evidenceImages.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-2">
            {dispute.evidenceImages.map((url, idx) => (
              <a
                key={`${url}-${idx}`}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="block size-16 overflow-hidden rounded border border-line bg-canvas hover:border-action"
              >
                <img src={url} alt={t('dispute.evidenceAlt', { index: idx + 1 })} className="size-full object-cover" />
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

// Thông tin hoàn tiền của đơn: COMPLETED (khung xanh + mã giao dịch có nút Copy), REJECTED (dòng đỏ + liên hệ Support),
// hoặc REQUESTED / PROCESSING (hiện lại tài khoản đã nhập đọc từ order.refund kèm nút Edit, hoặc form nhập mới).
function RefundAccountCard({
  order,
  onRefundUpdated,
}: {
  order: Order
  onRefundUpdated: (refund: BuyerOrderRefund) => void
}) {
  const { t } = useTranslation('orders')
  const { showToast } = useToast()
  const { user } = useAuth()
  const userId = user?.id
  const refund = order.refund ?? null
  const hasSavedFromOrder = Boolean(
    refund?.buyerBankName && refund?.buyerAccountNumber && refund?.buyerAccountHolderName,
  )

  // Tài khoản đã nhớ trên máy này (lần hoàn tiền trước): điền sẵn khi đơn chưa có tài khoản
  const [remembered, setRemembered] = useState(() => loadRefundAccount(userId))
  const prefill = hasSavedFromOrder ? null : remembered
  const [bankName, setBankName] = useState(refund?.buyerBankName ?? prefill?.bankName ?? '')
  const [accountNumber, setAccountNumber] = useState(prefill?.accountNumber ?? '')
  const [accountHolderName, setAccountHolderName] = useState(
    refund?.buyerAccountHolderName ?? prefill?.accountHolderName ?? '',
  )
  const [rememberAccount, setRememberAccount] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [savedAccount, setSavedAccount] = useState<RefundAccountResult | null>(null)
  const [editing, setEditing] = useState(!hasSavedFromOrder)
  const [copiedRef, setCopiedRef] = useState(false)

  useEffect(() => {
    if (!copiedRef) return
    const timer = window.setTimeout(() => setCopiedRef(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedRef])

  if (refund?.status === 'COMPLETED') {
    const accountSummary = [refund.buyerBankName, refund.buyerAccountNumber].filter(Boolean).join(' · ')
    const handleCopyReference = async () => {
      if (!refund.bankReferenceCode) return
      try {
        await navigator.clipboard.writeText(refund.bankReferenceCode)
        setCopiedRef(true)
        showToast({
          type: 'success',
          title: t('refund.toasts.copiedTitle'),
          message: t('refund.toasts.copiedMessage'),
        })
      } catch {
        showToast({
          type: 'error',
          title: t('refund.toasts.copyFailedTitle'),
          message: t('refund.toasts.copyFailedMessage'),
        })
      }
    }

    return (
      <section aria-labelledby="refund-completed-title" className={cn(CARD, 'border-success/40 bg-success/5 p-4 sm:p-6')}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Icon name="check_circle" className="text-[20px] text-success" />
              <h2 id="refund-completed-title" className="m-0 text-base font-semibold text-ink">
                {t('refund.completedTitle')}
              </h2>
              <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', REFUND_STATUS.COMPLETED.pill)}>
                {t('refundStatus.COMPLETED')}
              </span>
            </div>
            <p className="m-0 text-xs text-muted">
              {t('refund.completedDesc', { code: refund.refundCode })}
            </p>
          </div>
        </div>

        <dl className="m-0 mt-4 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded border border-success/25 bg-surface px-3 py-2">
            <dt className="text-muted">{t('refund.refundAmount')}</dt>
            <dd className="m-0 mt-0.5 font-semibold text-success tabular-nums">
              {formatMoney(refund.amount, refund.currency)}
            </dd>
          </div>
          <div className="rounded border border-success/25 bg-surface px-3 py-2">
            <dt className="text-muted">{t('refund.transferredOn')}</dt>
            <dd className="m-0 mt-0.5 font-semibold text-ink tabular-nums">
              {refund.processedAt ? formatOrderDate(refund.processedAt) : '—'}
            </dd>
          </div>
          <div className="rounded border border-success/25 bg-surface px-3 py-2">
            <dt className="text-muted">{t('refund.receivingAccount')}</dt>
            <dd className="m-0 mt-0.5 font-semibold text-ink">
              {accountSummary || '—'}
            </dd>
            {refund.buyerAccountHolderName && (
              <dd className="m-0 mt-0.5 text-[11px] text-muted">{refund.buyerAccountHolderName}</dd>
            )}
          </div>
          <div className="rounded border border-success/25 bg-surface px-3 py-2">
            <dt className="text-muted">{t('refund.bankReferenceCode')}</dt>
            <dd className="m-0 mt-1 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-semibold break-all text-ink">
                {refund.bankReferenceCode ?? '—'}
              </span>
              {refund.bankReferenceCode && (
                <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopyReference()} className="h-7 px-2 text-xs">
                  <Icon name={copiedRef ? 'check' : 'content_copy'} className="text-[14px]" />
                  {copiedRef ? t('refund.copied') : t('refund.copy')}
                </Button>
              )}
            </dd>
          </div>
        </dl>
      </section>
    )
  }

  if (refund?.status === 'REJECTED') {
    return (
      <section aria-labelledby="refund-rejected-title" className={cn(CARD, 'border-danger/40 bg-danger/5 p-4 sm:p-6')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Icon name="cancel" className="text-[20px] text-danger" />
            <h2 id="refund-rejected-title" className="m-0 text-base font-semibold text-danger">
              {t('refund.rejectedTitle')}
            </h2>
            <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', REFUND_STATUS.REJECTED.pill)}>
              {t('refundStatus.REJECTED')}
            </span>
          </div>
          <span className="text-xs font-mono text-muted">#{refund.refundCode}</span>
        </div>
        <p className="m-0 mt-2 text-sm text-ink">
          {t('refund.rejectedPrefix')}{' '}
          <strong className="font-semibold tabular-nums">{formatMoney(refund.amount, refund.currency)}</strong>{' '}
          {t('refund.rejectedMiddle')}{' '}
          <Link to={ROUTES.help} className="font-semibold text-action hover:underline">
            {t('refund.supportLink')}
          </Link>{' '}
          {t('refund.rejectedSuffix')}
        </p>
      </section>
    )
  }

  const displayAccount = savedAccount
    ? {
        refundCode: savedAccount.refundCode,
        amount: savedAccount.amount,
        currency: savedAccount.currency,
        buyerBankName: savedAccount.buyerBankName,
        buyerAccountNumber: savedAccount.buyerAccountNumber,
        buyerAccountHolderName: savedAccount.buyerAccountHolderName,
        updatedAt: savedAccount.updatedAt,
      }
    : hasSavedFromOrder && refund
      ? {
          refundCode: refund.refundCode,
          amount: refund.amount,
          currency: refund.currency,
          buyerBankName: refund.buyerBankName!,
          buyerAccountNumber: refund.buyerAccountNumber!,
          buyerAccountHolderName: refund.buyerAccountHolderName!,
          updatedAt: null,
        }
      : null

  const refundAmount = displayAccount?.amount ?? refund?.amount ?? order.totalAmount
  const refundCurrency = displayAccount?.currency ?? refund?.currency ?? order.currency
  const refundStatusBadge = refund ? REFUND_STATUS[refund.status] : null
  const maskedAccountHint =
    !savedAccount && displayAccount?.buyerAccountNumber.includes('*') ? displayAccount.buyerAccountNumber : null

  const startEditing = () => {
    setFormError(null)
    setBankName(displayAccount?.buyerBankName ?? '')
    setAccountHolderName(displayAccount?.buyerAccountHolderName ?? '')
    // BE masks buyerAccountNumber (****1234) on GET; avoid prefilling asterisks so saved digits are never overwritten.
    // Số đã nhớ trên máy khớp 4 số cuối với số BE che thì điền lại luôn
    const maskedTail = maskedAccountHint?.replace(/\*/g, '') ?? ''
    const rememberedNumber =
      remembered && maskedTail && remembered.accountNumber.endsWith(maskedTail) ? remembered.accountNumber : ''
    setAccountNumber(savedAccount?.buyerAccountNumber ?? rememberedNumber)
    setEditing(true)
  }

  const forgetSavedAccount = () => {
    forgetRefundAccount(userId)
    setRemembered(null)
    setRememberAccount(false)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return

    const cleanBank = bankName.trim()
    const cleanAccount = accountNumber.trim()
    const cleanHolder = accountHolderName.trim().toUpperCase()

    if (cleanBank.length < 2 || cleanBank.length > 100) {
      setFormError(t('refund.errors.bankLength'))
      return
    }
    if (cleanAccount.length < 6 || cleanAccount.length > 50) {
      setFormError(t('refund.errors.accountLength'))
      return
    }
    if (cleanAccount.includes('*')) {
      setFormError(t('refund.errors.noAsterisks'))
      return
    }
    if (cleanHolder.length < 2 || cleanHolder.length > 150) {
      setFormError(t('refund.errors.holderLength'))
      return
    }

    setSaving(true)
    setFormError(null)
    try {
      const res = await ordersApi.updateRefundAccount(order.id, {
        bankName: cleanBank,
        accountNumber: cleanAccount,
        accountHolderName: cleanHolder,
      })
      setSavedAccount(res)
      // Nhớ (hoặc quên) tài khoản trên máy này cho lần hoàn tiền sau
      if (rememberAccount) {
        const next = { bankName: cleanBank, accountNumber: cleanAccount, accountHolderName: cleanHolder }
        saveRefundAccount(userId, next)
        setRemembered(next)
      } else {
        forgetRefundAccount(userId)
        setRemembered(null)
      }
      setBankName(res.buyerBankName)
      setAccountNumber(res.buyerAccountNumber)
      setAccountHolderName(res.buyerAccountHolderName)
      setEditing(false)
      onRefundUpdated({
        refundCode: res.refundCode,
        status: res.status,
        amount: res.amount,
        currency: res.currency,
        buyerBankName: res.buyerBankName,
        buyerAccountNumber: res.buyerAccountNumber,
        buyerAccountHolderName: res.buyerAccountHolderName,
        bankReferenceCode: refund?.bankReferenceCode ?? null,
        processedAt: refund?.processedAt ?? null,
      })
      showToast({
        type: 'success',
        title: t('refund.toasts.savedTitle'),
        message: t('refund.toasts.savedMessage'),
      })
    } catch (err) {
      const apiErr = toApiError(err)
      const msg = isRefundErrorCode(apiErr.errorCode)
        ? t(`refund.errors.${apiErr.errorCode}`)
        : apiErr.message
      setFormError(msg)
      showToast({
        type: 'error',
        title: t('refund.toasts.saveFailedTitle'),
        message: msg,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="refund-account-title" className={cn(CARD, 'p-4 sm:p-6')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Icon name="payments" className="text-[20px] text-action" />
            <h2 id="refund-account-title" className="m-0 text-base font-semibold text-ink">
              {t('refund.cardTitle')}
            </h2>
            {refund && refundStatusBadge && (
              <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', refundStatusBadge.pill)}>
                {t(`refundStatus.${refund.status}`)}
              </span>
            )}
          </div>
          <p className="m-0 text-xs text-muted">
            {t('refund.cardDescPrefix')}{' '}
            <strong className="font-semibold text-ink tabular-nums">
              {formatMoney(refundAmount, refundCurrency)}
            </strong>
            .
          </p>
        </div>
        {displayAccount && !editing && (
          <Button type="button" variant="secondary" size="sm" onClick={startEditing}>
            <Icon name="edit" className="text-[16px]" />
            {t('refund.edit')}
          </Button>
        )}
      </div>

      {displayAccount && !editing ? (
        <div className="mt-4 rounded border border-success/30 bg-success/5 p-3.5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-ink">
              <Icon name="check_circle" className="text-[18px] text-success" />
              {t('refund.savedForCode', { code: displayAccount.refundCode })}
            </span>
            {displayAccount.updatedAt && (
              <span className="text-xs text-muted tabular-nums">
                {t('refund.updatedAt', { date: formatOrderDate(displayAccount.updatedAt) })}
              </span>
            )}
          </div>
          <dl className="m-0 mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded border border-line bg-surface px-3 py-2">
              <dt className="text-muted">{t('refund.bankName')}</dt>
              <dd className="m-0 mt-0.5 font-semibold text-ink">{displayAccount.buyerBankName}</dd>
            </div>
            <div className="rounded border border-line bg-surface px-3 py-2">
              <dt className="text-muted">{t('refund.accountNumber')}</dt>
              <dd className="m-0 mt-0.5 font-mono font-semibold text-ink tabular-nums">
                {displayAccount.buyerAccountNumber}
              </dd>
            </div>
            <div className="rounded border border-line bg-surface px-3 py-2">
              <dt className="text-muted">{t('refund.accountHolder')}</dt>
              <dd className="m-0 mt-0.5 font-semibold text-ink">{displayAccount.buyerAccountHolderName}</dd>
            </div>
            <div className="rounded border border-line bg-surface px-3 py-2">
              <dt className="text-muted">{t('refund.refundAmount')}</dt>
              <dd className="m-0 mt-0.5 font-semibold text-price tabular-nums">
                {formatMoney(displayAccount.amount, displayAccount.currency)}
              </dd>
            </div>
          </dl>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="refund-bank-name" className="text-xs font-semibold text-ink">
                {t('refund.bankName')} <span className="text-danger">*</span>
              </label>
              <input
                id="refund-bank-name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                disabled={saving}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder={t('refund.bankPlaceholder')}
                className="h-9 rounded border border-line bg-surface px-3 text-sm text-ink focus:border-action focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="refund-account-number" className="text-xs font-semibold text-ink">
                {t('refund.accountNumber')} <span className="text-danger">*</span>
              </label>
              <input
                id="refund-account-number"
                type="text"
                inputMode="numeric"
                required
                minLength={6}
                maxLength={50}
                disabled={saving}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={maskedAccountHint ? t('refund.reenterFullNumber', { masked: maskedAccountHint }) : t('refund.accountChars')}
                className="h-9 rounded border border-line bg-surface px-3 font-mono text-sm text-ink tabular-nums focus:border-action focus:outline-none disabled:opacity-60"
              />
              {maskedAccountHint && (
                <span className="text-[11px] text-muted">
                  {t('refund.savedMaskedHint', { masked: maskedAccountHint })}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="refund-account-holder" className="text-xs font-semibold text-ink">
                {t('refund.accountHolderName')} <span className="text-danger">*</span>
              </label>
              <input
                id="refund-account-holder"
                type="text"
                required
                minLength={2}
                maxLength={150}
                disabled={saving}
                value={accountHolderName}
                onChange={(e) => setAccountHolderName(e.target.value.toUpperCase())}
                placeholder={t('refund.holderPlaceholder')}
                className="h-9 rounded border border-line bg-surface px-3 text-sm uppercase text-ink focus:border-action focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          {/* Đã điền sẵn từ tài khoản nhớ trên máy */}
          {remembered && (
            <p className="m-0 flex flex-wrap items-center gap-1 text-xs text-muted">
              <Icon name="devices" className="text-[16px] text-action" />
              {t('refund.savedOnDevice')} <strong className="font-semibold text-ink">{describeRefundAccount(remembered)}</strong>
              <span aria-hidden>·</span>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setBankName(remembered.bankName)
                  setAccountNumber(remembered.accountNumber)
                  setAccountHolderName(remembered.accountHolderName)
                  setFormError(null)
                }}
                className="font-semibold text-action hover:underline disabled:opacity-60"
              >
                {t('refund.useIt')}
              </button>
              <span aria-hidden>·</span>
              <button
                type="button"
                disabled={saving}
                onClick={forgetSavedAccount}
                className="font-semibold text-muted hover:text-danger hover:underline disabled:opacity-60"
              >
                {t('refund.forget')}
              </button>
            </p>
          )}

          {formError && (
            <p role="alert" className="m-0 text-xs font-medium text-danger">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={rememberAccount}
                disabled={saving}
                onChange={(e) => setRememberAccount(e.target.checked)}
                className="size-4 accent-[var(--color-action)]"
              />
              {t('refund.rememberDevice')}
            </label>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {displayAccount && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={() => {
                    setFormError(null)
                    setEditing(false)
                  }}
                >
                  {t('actions.cancel', { ns: 'common' })}
                </Button>
              )}
              <Button type="submit" size="sm" disabled={saving}>
                <Icon name={saving ? 'progress_activity' : 'check'} className={cn('text-[16px]', saving && 'animate-spin')} />
                {saving ? t('refund.saving') : t('refund.saveAccount')}
              </Button>
            </div>
          </div>
        </form>
      )}
    </section>
  )
}

function DisputeDialog({
  order,
  open,
  onOpenChange,
  onCreated,
  onWindowExpired,
}: {
  order: Order
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (dispute: CreatedDispute) => void
  onWindowExpired: () => void
}) {
  const { t } = useTranslation('orders')
  const { showToast } = useToast()
  const [reasonCategory, setReasonCategory] = useState<DisputeReason>('DAMAGED')
  const [description, setDescription] = useState('')
  const [evidenceImages, setEvidenceImages] = useState<string[]>([])
  const [manualUrl, setManualUrl] = useState('')
  const [showUrlField, setShowUrlField] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const trimmedDesc = description.trim()
  const remainingSlots = Math.max(0, MAX_EVIDENCE_IMAGES - evidenceImages.length)

  const handleAddManualUrl = () => {
    const clean = manualUrl.trim()
    if (!clean || evidenceImages.length >= MAX_EVIDENCE_IMAGES) return
    if (!/^https?:\/\//i.test(clean)) {
      setFormError(t('dispute.errors.invalidUrl'))
      return
    }
    setFormError(null)
    setEvidenceImages((prev) => [...prev, clean])
    setManualUrl('')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (trimmedDesc.length < DISPUTE_DESCRIPTION_MIN || trimmedDesc.length > DISPUTE_DESCRIPTION_MAX) {
      setFormError(t('dispute.errors.descriptionLength', { min: DISPUTE_DESCRIPTION_MIN }))
      return
    }

    setSubmitting(true)
    setFormError(null)
    try {
      const created = await disputesApi.createDispute(order.id, {
        reasonCategory,
        evidenceDescription: trimmedDesc,
        evidenceImages,
      })
      showToast({
        type: 'success',
        title: t('dispute.toasts.submittedTitle'),
        message: t('dispute.toasts.submittedMessage', { code: order.orderCode }),
      })
      onCreated(created)
    } catch (err) {
      console.error('[dispute] createDispute failed:', err)
      const apiErr = toApiError(err)
      if (apiErr.errorCode === 'DISPUTE_WINDOW_EXPIRED') {
        showToast({
          type: 'error',
          title: t('dispute.toasts.expiredTitle'),
          message: t('dispute.toasts.expiredMessage', { hours: DISPUTE_WINDOW_HOURS }),
        })
        onWindowExpired()
      } else if (apiErr.errorCode === 'DISPUTE_ALREADY_EXISTS') {
        showToast({
          type: 'error',
          title: t('dispute.toasts.alreadySubmittedTitle'),
          message: t('dispute.toasts.alreadySubmittedMessage'),
        })
        onWindowExpired()
      } else {
        setFormError(t('dispute.errors.submitFailed'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('dispute.dialogTitle', { code: order.orderCode })}</DialogTitle>
          <DialogDescription>
            {t('dispute.dialogDesc', { hours: DISPUTE_WINDOW_HOURS })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="dispute-reason" className="text-[13px] font-semibold text-ink">
              {t('dispute.reasonField')} <span className="text-danger">*</span>
            </label>
            <NativeSelect
              id="dispute-reason"
              value={reasonCategory}
              disabled={submitting}
              onChange={(e) => setReasonCategory(e.target.value as DisputeReason)}
            >
              {DISPUTE_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {t(`disputeReasons.${r.value}`)}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="dispute-description" className="text-[13px] font-semibold text-ink">
                {t('dispute.descriptionField')} <span className="text-danger">*</span>
              </label>
              <span className="text-xs text-muted tabular-nums">{trimmedDesc.length}/{DISPUTE_DESCRIPTION_MAX}</span>
            </div>
            <textarea
              id="dispute-description"
              rows={4}
              value={description}
              disabled={submitting}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('dispute.descriptionPlaceholder', { min: DISPUTE_DESCRIPTION_MIN })}
              aria-describedby="dispute-description-hint"
              className="w-full rounded border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-action focus:outline-none"
            />
            {/* Nút gửi luôn bấm được; còn thiếu chữ thì nói rõ thiếu bao nhiêu thay vì để nút xám */}
            <p id="dispute-description-hint" className="m-0 text-xs text-muted">
              {trimmedDesc.length < DISPUTE_DESCRIPTION_MIN
                ? t('dispute.descriptionMore', { count: DISPUTE_DESCRIPTION_MIN - trimmedDesc.length })
                : t('dispute.descriptionHintReady')}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ink">
                {t('dispute.photosLabel', { count: evidenceImages.length, max: MAX_EVIDENCE_IMAGES })}
              </span>
              {!showUrlField && remainingSlots > 0 && (
                <button
                  type="button"
                  onClick={() => setShowUrlField(true)}
                  className="cursor-pointer text-xs font-medium text-action hover:underline"
                >
                  {t('dispute.pasteImageLink')}
                </button>
              )}
            </div>

            {remainingSlots > 0 && (
              <ImageDropzone
                multiple
                compact
                maxFiles={remainingSlots}
                disabled={submitting}
                onUploaded={(url) => setEvidenceImages((prev) => [...prev, url].slice(0, MAX_EVIDENCE_IMAGES))}
                onUnavailable={() => setShowUrlField(true)}
              />
            )}

            {showUrlField && remainingSlots > 0 && (
              <div className="flex gap-2">
                <input
                  type="url"
                  value={manualUrl}
                  disabled={submitting}
                  onChange={(e) => setManualUrl(e.target.value)}
                  placeholder="https://example.com/photo.jpg"
                  className="min-w-0 flex-1 rounded border border-line bg-surface px-3 py-1.5 text-xs text-ink focus:border-action focus:outline-none"
                />
                <Button type="button" variant="secondary" size="sm" onClick={handleAddManualUrl} disabled={submitting || !manualUrl.trim()}>
                  {t('dispute.addLink')}
                </Button>
              </div>
            )}

            {evidenceImages.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {evidenceImages.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative size-16 overflow-hidden rounded border border-line bg-canvas">
                    <img src={url} alt={t('dispute.evidenceAlt', { index: idx + 1 })} className="size-full object-cover" />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setEvidenceImages((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={t('dispute.removePhotoAria', { index: idx + 1 })}
                      className="absolute top-0.5 right-0.5 flex size-5 cursor-pointer items-center justify-center rounded-full bg-ink/80 text-white hover:bg-danger"
                    >
                      <Icon name="close" className="text-[12px]" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {formError && (
            <p role="alert" className="m-0 text-xs font-medium text-danger">
              {formError}
            </p>
          )}

          <DialogFooter className="pt-2">
            <Button type="button" variant="secondary" disabled={submitting} onClick={() => onOpenChange(false)}>
              {t('actions.cancel', { ns: 'common' })}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t('dispute.submitting') : t('dispute.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

type TimelineFlowStatus = 'PENDING_PAYMENT' | 'PAID' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'REFUND_REQUESTED' | 'REFUNDED'
const TIMELINE_BASE_STATUSES: TimelineFlowStatus[] = ['PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED']

// Dòng thời gian theo máy trạng thái. Đơn huỷ: hiện các bước đã qua rồi bước "Cancelled" kèm lý do.
function StatusTimeline({ order }: { order: Order }) {
  const { t } = useTranslation('orders')
  // COD: BE tạo đơn thẳng ở PROCESSING (không giữ hàng, không có bước thanh toán)
  const baseFlow =
    order.paymentMethod === 'COD'
      ? TIMELINE_BASE_STATUSES.filter((s) => s !== 'PAID').map((s) => ({
          status: s as OrderStatus,
          title: t(`flow.${s}.title`),
          hint: s === 'PENDING_PAYMENT' ? t('flow.PENDING_PAYMENT.codHint') : t(`flow.${s}.hint`),
        }))
      : TIMELINE_BASE_STATUSES.map((s) => ({
          status: s as OrderStatus,
          title: t(`flow.${s}.title`),
          hint: t(`flow.${s}.hint`),
        }))

  // Chỉ thêm bước hoàn tiền khi lịch sử đơn có DELIVERED (khiếu nại được chấp thuận sau giao)
  const returnedAfterDelivery =
    (order.status === 'REFUND_REQUESTED' || order.status === 'REFUNDED') &&
    order.history.some((h) => h.status === 'DELIVERED')

  const isRefundRequested = order.status === 'REFUND_REQUESTED' && returnedAfterDelivery
  const isRefunded = order.status === 'REFUNDED' && returnedAfterDelivery

  const refundStep = isRefundRequested
    ? {
        status: 'REFUND_REQUESTED' as OrderStatus,
        title: t('flow.REFUND_REQUESTED.title'),
        hint: t('flow.REFUND_REQUESTED.hint'),
      }
    : isRefunded
      ? {
          status: 'REFUNDED' as OrderStatus,
          title: t('flow.REFUNDED.title'),
          hint: t('flow.REFUNDED.hint'),
        }
      : null

  const flow = refundStep ? [...baseFlow, refundStep] : baseFlow

  // Bước "Order placed" lấy giờ tạo đơn (đơn cũ không có dòng lịch sử lúc tạo, đơn COD bắt đầu từ PROCESSING)
  const timeOf = (status: string) =>
    order.history.find((h) => h.status === status)?.changedAt ??
    (status === 'PENDING_PAYMENT'
      ? order.createdAt
      : (status === 'REFUND_REQUESTED' || status === 'REFUNDED') && order.status === status
        ? order.updatedAt
        : undefined)

  const isCancelledOrder =
    order.status === 'CANCELLED' ||
    order.status === 'PAYMENT_FAILED' ||
    ((order.status === 'REFUND_REQUESTED' || order.status === 'REFUNDED') && !returnedAfterDelivery)

  const cancelTitle =
    order.status === 'REFUNDED'
      ? t('flow.cancelledTitles.REFUNDED')
      : order.status === 'REFUND_REQUESTED'
        ? t('flow.cancelledTitles.REFUND_REQUESTED')
        : order.status === 'PAYMENT_FAILED'
          ? t('flow.cancelledTitles.PAYMENT_FAILED')
          : t('flow.cancelledTitles.CANCELLED')

  const cancelEntry = order.history.findLast(
    (h) => h.status === 'CANCELLED' || h.status === 'REFUNDED' || h.status === 'REFUND_REQUESTED' || h.status === 'PAYMENT_FAILED',
  )
  const cancelTime = cancelEntry?.changedAt ?? order.updatedAt

  const currentIndex = flow.findIndex((s) => s.status === order.status)
  // Đơn huỷ / hoàn tiền trước giao: chỉ các bước đã thật sự qua (có trong lịch sử), ít nhất là "Order placed"
  const steps = isCancelledOrder ? flow.filter((s, i) => i === 0 || timeOf(s.status)) : flow

  return (
    <section aria-labelledby="timeline-title" className={cn(CARD, 'p-4 sm:p-6')}>
      <h2 id="timeline-title" className="m-0 flex items-center gap-2 text-lg font-semibold">
        <Icon name="local_shipping" className="text-[22px] text-action" />
        {t('detail.timelineTitle')}
      </h2>
      <ol className="m-0 mt-4 list-none p-0">
        {steps.map((step, i) => {
          let state: StepState
          if (isCancelledOrder) {
            state = 'done'
          } else if (order.status === 'COMPLETED' || isRefunded) {
            state = 'done'
          } else if (isRefundRequested) {
            state = i < currentIndex ? 'done' : 'amber'
          } else {
            state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'upcoming'
          }
          const time = timeOf(step.status)
          const isLast = i === steps.length - 1 && !isCancelledOrder
          return (
            <TimelineStep key={step.status} state={state} title={step.title} time={time} hint={state === 'upcoming' ? undefined : step.hint} isLast={isLast} />
          )
        })}
        {isCancelledOrder && (
          <TimelineStep state="cancelled" title={cancelTitle} time={cancelTime} isLast />
        )}
      </ol>
    </section>
  )
}

type StepState = 'done' | 'current' | 'upcoming' | 'cancelled' | 'amber'

function TimelineStep({ state, title, time, hint, isLast }: { state: StepState; title: string; time?: string; hint?: string; isLast: boolean }) {
  const dot = {
    done: 'bg-success text-white',
    current: 'bg-action text-white ring-4 ring-brand-tint',
    upcoming: 'border-2 border-line bg-surface text-muted',
    cancelled: 'bg-danger text-white',
    amber: 'bg-amber text-white ring-4 ring-amber/25',
  }[state]
  const icon = { done: 'check', current: 'radio_button_checked', upcoming: '', cancelled: 'close', amber: 'replay' }[state]
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0" aria-current={state === 'current' || state === 'amber' ? 'step' : undefined}>
      {!isLast && (
        <span
          className={cn(
            'absolute top-7 bottom-0 left-[13px] w-0.5',
            state === 'done' ? 'bg-success/50' : state === 'amber' ? 'bg-amber/50' : 'bg-line',
          )}
          aria-hidden="true"
        />
      )}
      <span className={cn('relative flex size-7 shrink-0 items-center justify-center rounded-full', dot)} aria-hidden="true">
        {icon && <Icon name={icon} className="text-[16px]" />}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5 pt-0.5">
        <p
          className={cn(
            'm-0 text-sm font-semibold',
            state === 'upcoming' && 'font-normal text-muted',
            state === 'current' && 'text-action',
            state === 'cancelled' && 'text-danger',
            state === 'amber' && 'text-amber-on-white',
          )}
        >
          {title}
        </p>
        {time && <p className="m-0 text-xs text-muted tabular-nums">{formatOrderDate(time)}</p>}
        {hint && <p className="m-0 text-[13px] text-muted">{hint}</p>}
      </div>
    </li>
  )
}

// FE-05: ShipmentCard 5 bước hiển thị tiến trình Đặt hàng → Đã thanh toán → Đang chuẩn bị → Đang giao (GHN) → Giao thành công,
// kèm logo GHN + mã vận đơn có nút copy + giờ cập nhật gần nhất.
function ShippingCard({ order }: { order: Order }) {
  const { t } = useTranslation('orders')
  const entry = order.history.findLast((h) => h.status === 'SHIPPED')
  const shipment = shipmentOf(order, entry?.reason)
  return (
    <section aria-labelledby="shipping-title" className={cn(CARD, 'p-4 sm:p-6')}>
      <h2 id="shipping-title" className="m-0 flex items-center gap-2 text-base font-semibold">
        <Icon name="local_shipping" className="text-[20px] text-action" />
        {t('detail.shippingTitle')}
      </h2>
      <ShipmentCard
        shipment={shipment}
        shippedAt={entry?.changedAt}
        status={order.status}
        paymentMethod={order.paymentMethod}
        history={order.history}
        createdAt={order.createdAt}
        updatedAt={order.updatedAt}
        className="mt-3"
      />
    </section>
  )
}

function ItemsCard({
  order,
  onWriteReview,
}: {
  order: Order
  onWriteReview: (item: OrderItem) => void
}) {
  const { t } = useTranslation('orders')
  const { t: te } = useTranslation('engagement')
  return (
    <section aria-labelledby="items-title" className={CARD}>
      <h2 id="items-title" className="m-0 flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 text-base font-semibold sm:px-6">
        <Icon name="storefront" className="text-[20px] text-action" />
        {order.shopName ? t('detail.sellerTitle', { name: order.shopName }) : t('detail.itemsTitle')}
        <span className="text-[13px] font-normal text-muted">
          · {t('detail.itemCount', { count: order.items.length })}
        </span>
      </h2>
      <ul className="m-0 list-none divide-y divide-line p-4 sm:px-6">
        {order.items.map((item) => {
          const eligible = canReviewOrderItem(order.status, item.reviewId)
          const alreadyReviewed = order.status === 'COMPLETED' && Boolean(item.reviewId)
          return (
            <OrderItemRow
              key={item.id}
              item={item}
              action={
                eligible ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => onWriteReview(item)}
                    className="h-7 border-action px-2.5 text-xs text-action hover:bg-action/10"
                  >
                    <MessageSquarePlus className="size-3.5 shrink-0" />
                    {te('reviews.writeBtn')}
                  </Button>
                ) : alreadyReviewed ? (
                  <span className="inline-flex items-center gap-1 rounded border border-success/30 bg-success/5 px-2 py-0.5 text-xs font-medium text-success">
                    <Icon name="check_circle" className="text-[14px]" />
                    {te('reviews.reviewedBadge')}
                  </span>
                ) : undefined
              }
            />
          )
        })}
      </ul>
      <p className="m-0 border-t border-line px-4 py-2.5 text-xs text-muted sm:px-6">{t('detail.pricesSnapshotNote')}</p>
    </section>
  )
}

function PriceCard({
  order,
  isPendingAuction,
  wallet,
  walletLoading,
  isCoinLocked,
  useCoinsEnabled,
  onToggleUseCoins,
  selectedCoins,
  maxCoins,
  onChangeCoins,
  coinDiscountAmount,
  payableAmount,
  creatingPayosLink,
  onAuctionPayNow,
}: {
  order: Order
  isPendingAuction: boolean
  wallet: CoinWallet | null
  walletLoading: boolean
  isCoinLocked: boolean
  useCoinsEnabled: boolean
  onToggleUseCoins: (enabled: boolean) => void
  selectedCoins: number
  maxCoins: number
  onChangeCoins: (coins: number) => void
  coinDiscountAmount: number
  payableAmount: number
  creatingPayosLink: boolean
  onAuctionPayNow: () => void
}) {
  const { t } = useTranslation('orders')
  const count = order.items.reduce((sum, i) => sum + i.quantity, 0)
  const locked = wallet ? lockedCoins(wallet) : 0
  return (
    <section aria-labelledby="price-title" className={cn(CARD, 'p-4 sm:p-6')}>
      <h2 id="price-title" className="m-0 flex items-center gap-2 text-base font-semibold">
        <Icon name="receipt_long" className="text-[20px] text-action" />
        {t('detail.paymentSummaryTitle')}
      </h2>
      {/* gap-x-0 + pl-4 ở cột tiền: đường kẻ trên dòng Total liền một mạch */}
      <dl className="m-0 mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-y-2 text-sm">
        <dt className="text-muted">{t('detail.itemsSubtotal', { count })}</dt>
        <dd className="m-0 pl-4 text-right tabular-nums">{formatMoney(order.subtotal)}</dd>
        <dt className="text-muted">{t('detail.shippingFee')}</dt>
        <dd className="m-0 pl-4 text-right tabular-nums">
          {order.shippingFee > 0 ? formatMoney(order.shippingFee) : <span className="text-success">{t('detail.free')}</span>}
        </dd>
        {coinDiscountAmount > 0 && (
          <>
            <dt className="text-success">{t('detail.coinDiscount')}</dt>
            <dd className="m-0 pl-4 text-right font-semibold text-success tabular-nums">−{formatMoney(coinDiscountAmount)}</dd>
          </>
        )}
        <dt className="border-t border-line pt-3 text-base font-semibold">{t('detail.total')}</dt>
        <dd className="m-0 border-t border-line pt-3 pl-4 text-right text-xl font-bold text-price tabular-nums">{formatMoney(payableAmount)}</dd>
      </dl>

      {isPendingAuction && (
        <div className="mt-4 rounded border border-line bg-canvas/60 p-3.5 space-y-2.5 text-xs">
          {isCoinLocked ? (
            <p className="m-0 flex items-center gap-1.5 text-muted">
              <Icon name="lock" className="text-[16px] text-amber-600 shrink-0" />
              <span>{t('detail.coinLockedNotice')}</span>
            </p>
          ) : walletLoading || wallet ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 font-semibold text-ink cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={useCoinsEnabled && maxCoins > 0}
                    disabled={creatingPayosLink || maxCoins <= 0}
                    onChange={(e) => onToggleUseCoins(e.target.checked)}
                    className="size-4 accent-[var(--color-action)] disabled:cursor-not-allowed"
                  />
                  <span className="inline-flex items-center gap-1">
                    <Icon name="monetization_on" className="text-[16px] text-amber-500" />
                    {t('detail.useNexusCoins')}
                  </span>
                </label>
                {walletLoading ? (
                  <span className="inline-block h-3.5 w-24 animate-pulse rounded bg-line" />
                ) : wallet ? (
                  <span className="text-muted tabular-nums">
                    {t('detail.available')}{' '}
                    <strong className="text-ink">{t('detail.coinsUnit', { coins: formatCoins(wallet.availableBalance) })}</strong>
                  </span>
                ) : null}
              </div>

              {wallet && locked > 0 && (
                <p className="m-0 text-[11px] text-amber-800 dark:text-amber-300">
                  {t('detail.welcomeCoinsUnlock', { coins: formatCoins(locked) })}
                </p>
              )}

              {wallet && maxCoins === 0 && wallet.availableBalance > 0 && (
                <p className="m-0 text-[11px] text-muted">
                  {t('detail.minPayosCash', { amount: formatMoney(wallet.minCashPayableVnd) })}
                </p>
              )}

              {useCoinsEnabled && wallet && maxCoins > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-line/80">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={maxCoins}
                      step={1}
                      aria-label={t('detail.coinsToUseAria')}
                      disabled={creatingPayosLink}
                      value={selectedCoins}
                      onChange={(e) => {
                        const parsed = Number(e.target.value)
                        onChangeCoins(Number.isFinite(parsed) ? parsed : 0)
                      }}
                      className="h-8 min-w-0 flex-1 rounded border border-line bg-surface px-2.5 text-xs font-semibold text-ink tabular-nums focus:border-action focus:outline-none"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={creatingPayosLink || selectedCoins === maxCoins}
                      onClick={() => onChangeCoins(maxCoins)}
                      className="h-8 px-2.5 text-xs shrink-0"
                    >
                      {t('detail.maxCoins', { coins: formatCoins(maxCoins) })}
                    </Button>
                  </div>
                  <p className="m-0 text-[11px] text-muted">
                    {t('detail.auctionCoinHint', { percent: wallet.maxDiscountPercent, min: formatMoney(wallet.minCashPayableVnd) })}
                  </p>
                </div>
              )}
            </>
          ) : null}

          <div className="pt-1 flex justify-end">
            <Button size="sm" disabled={creatingPayosLink} onClick={onAuctionPayNow}>
              <Icon
                name={creatingPayosLink ? 'progress_activity' : 'qr_code_2'}
                className={cn('text-[16px]', creatingPayosLink && 'animate-spin')}
              />
              {creatingPayosLink
                ? t('detail.preparingPayment')
                : t('detail.payNowAmount', { amount: formatMoney(payableAmount) })}
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}

function DeliveryCard({ order }: { order: Order }) {
  const { t } = useTranslation('orders')
  const address = order.shippingAddress
  const fullAddress = useShippingAddressText(address)
  return (
    <section aria-labelledby="delivery-title" className={cn(CARD, 'p-4 sm:p-6')}>
      <h2 id="delivery-title" className="m-0 flex items-center gap-2 text-base font-semibold">
        <Icon name="location_on" className="text-[20px] text-action" />
        {t('detail.deliveryAddressTitle')}
      </h2>
      {address ? (
        <div className="mt-3 flex flex-col gap-0.5 text-sm">
          <p className="m-0 font-semibold">
            {address.recipientName} <span className="font-normal text-muted">{address.recipientPhone}</span>
          </p>
          <p className="m-0 text-ink">{fullAddress}</p>
        </div>
      ) : (
        <p className="m-0 mt-3 text-sm text-muted">{t('detail.noDeliveryAddress')}</p>
      )}
    </section>
  )
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className={cn(CARD, 'flex flex-col gap-2 p-6')}>
        <div className="skeleton h-6 w-1/3" />
        <div className="skeleton h-4 w-1/2" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="skeleton h-72" />
        <div className="skeleton h-72" />
      </div>
    </div>
  )
}
