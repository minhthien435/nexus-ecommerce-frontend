import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ordersApi, paymentsApi, toApiError } from '@/api'
import CheckoutSteps from '@/components/checkout/CheckoutSteps'
import PayosQrCode from '@/components/checkout/PayosQrCode'
import ReviewOrderPanel from '@/components/checkout/ReviewOrderPanel'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCountdown } from '@/hooks/useCountdown'
import { useCart } from '@/hooks/useCart'
import { useToast } from '@/hooks/useToast'
import type { CheckoutLocationState } from '@/types'
import { formatCountdown, formatVND } from '@/utils/format'
import { hasPayosOrderLink, rememberPayosOrder } from '@/utils/payosReturn'

const PAY_STEP_KEYS = ['step1', 'step2', 'step3'] as const

// Đơn chỉ thành PAID khi webhook PayOS tới BE: trong lúc hiện mã, hỏi lại đơn mỗi 3 giây
const PAYMENT_POLL_MS = 3000

export default function PaymentPage() {
  const { t } = useTranslation('checkout')
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const orderId = searchParams.get('orderId') || ''
  const [reviewOpen, setReviewOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const { refresh: refreshCart } = useCart()

  const cancelAndReturnToCheckout = async () => {
    if (!order) return
    setIsCancelling(true)
    try {
      if (order.status === 'PENDING_PAYMENT') {
        await ordersApi.cancelOrder(order.id)
      }
      await refreshCart()
      showToast({
        type: 'success',
        title: t('payment.toasts.cancelledTitle'),
        message: t('payment.toasts.cancelledMessage'),
      })
      const state: CheckoutLocationState = {
        selectedItemIds: order.items.map((item) => item.skuId),
      }
      navigate(ROUTES.checkout, { replace: true, state })
    } catch (e) {
      setIsCancelling(false)
      showToast({
        type: 'error',
        title: t('payment.toasts.returnFailedTitle'),
        message: toApiError(e).message,
      })
    }
  }
  // Số tiền và hạn giữ hàng lấy từ đơn trên BE (không tin URL)
  const orderQuery = useAsync(() => (orderId ? ordersApi.getOrder(orderId) : Promise.resolve(null)), [orderId])
  const order = orderQuery.data ?? null
  const remainingSeconds = useCountdown(order?.holdExpiresAt)
  const totalAmount = order?.totalAmount ?? 0
  const isPending = order?.status === 'PENDING_PAYMENT'
  const expired = Boolean(order?.holdExpiresAt) && remainingSeconds <= 0
  const orderSource = order?.source ?? null
  const hasExistingDiscount = (order?.discountAmount ?? 0) > 0
  const rawUseCoinsParam = searchParams.get('useCoins')
  const requestedUseCoins =
    rawUseCoinsParam != null && Number(rawUseCoinsParam) > 0 ? Math.floor(Number(rawUseCoinsParam)) : undefined

  // Mở trang là xin link PayOS 1 lần để có mã VietQR. Đơn đang có link còn hiệu lực thì BE trả lại link cũ (F5 không tạo
  // thêm giao dịch); link hết hạn cùng lúc đơn hết giữ hàng (BE 50a78c1), nên đồng hồ dưới mã đếm theo holdExpiresAt
  const linkQuery = useAsync(async () => {
    if (!orderId || !isPending) return null
    const shouldApplyCoins =
      orderSource === 'AUCTION' &&
      !hasExistingDiscount &&
      !hasPayosOrderLink(orderId) &&
      requestedUseCoins != null &&
      requestedUseCoins > 0
    try {
      const nextLink = await paymentsApi.createPayosLink({
        orderId,
        useCoins: shouldApplyCoins ? requestedUseCoins : undefined,
      })
      rememberPayosOrder(nextLink.orderCode, orderId)
      return nextLink
    } catch (err) {
      const apiErr = toApiError(err)
      if (shouldApplyCoins && apiErr.errorCode === 'COIN_SELECTION_LOCKED') {
        showToast({
          type: 'warning',
          title: t('payment.toasts.coinLockedTitle'),
          message: apiErr.message,
        })
        const existingLink = await paymentsApi.createPayosLink({ orderId })
        rememberPayosOrder(existingLink.orderCode, orderId)
        return existingLink
      }
      throw err
    }
  }, [orderId, isPending, orderSource, hasExistingDiscount, requestedUseCoins])
  const link = linkQuery.data ?? null
  const coinDiscountAmount = link?.coinDiscountAmount ?? order?.discountAmount ?? order?.coinDiscountAmount ?? 0
  const payableAmount = link?.payableAmount ?? link?.amount ?? order?.payableAmount ?? totalAmount

  // Trong lúc hiện mã: hỏi lại đơn đều đặn (giữ dữ liệu cũ khi hỏi, trang không nháy)
  const { reload: reloadOrder } = orderQuery
  const waiting = Boolean(link) && isPending && !expired
  useEffect(() => {
    if (!waiting) return undefined
    const timer = setInterval(reloadOrder, PAYMENT_POLL_MS)
    return () => clearInterval(timer)
  }, [waiting, reloadOrder])

  // BE đã nhận tiền (webhook tới): sang trang kết quả, trang đó đọc lại đơn và báo thành công
  const paid = Boolean(order) && !isPending && order?.status !== 'CANCELLED'
  useEffect(() => {
    if (paid) navigate(`${ROUTES.checkoutResult}?orderId=${encodeURIComponent(orderId)}`, { replace: true })
  }, [paid, navigate, orderId])

  // Ai muốn trả trên trang PayOS (đổi máy, không quét được mã) vẫn mở được
  const openPayosPage = () => {
    if (!link) return
    setLeaving(true)
    // Bản mock trả link về chính trang kết quả của FE: chuyển trong app để không mất đơn mẫu (lưu trong bộ nhớ)
    const url = new URL(link.checkoutUrl)
    if (url.origin === window.location.origin) navigate(url.pathname + url.search, { replace: true })
    else window.location.assign(link.checkoutUrl)
  }

  if (orderId && orderQuery.loading && !order) {
    return (
      <main className="page-container py-16">
        <NexusLoader fullScreen />
      </main>
    )
  }

  // Đơn đã trả / đã huỷ, hoặc hết 15 phút giữ hàng ngay trên trang này
  if (order && (!isPending || expired)) {
    const isPaid = order.status !== 'PENDING_PAYMENT' && order.status !== 'CANCELLED'
    return (
      <main className="page-container py-16 text-center max-w-md mx-auto">
        <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isPaid ? 'bg-success/10 text-success' : 'bg-amber-500/10 text-amber-600'}`}>
          <Icon name={isPaid ? 'check_circle' : 'timer'} className="text-3xl" />
        </div>
        <h1 className="text-xl font-bold text-text mb-2">
          {isPaid ? t('payment.alreadyPaidTitle') : t('payment.cannotPayTitle')}
        </h1>
        <p className="text-sm text-text-secondary mb-6 leading-relaxed">
          {isPaid ? t('payment.alreadyPaidDesc') : t('payment.cannotPayDesc')}
        </p>
        <div className="flex justify-center gap-3">
          <Link to={ROUTES.account.order(order.orderCode)}>
            <Button variant="secondary" size="sm" className="text-xs">
              {t('payment.viewOrder')}
            </Button>
          </Link>
          <Link to={ROUTES.cart}>
            <Button size="sm" className="bg-brand hover:bg-brand/90 text-white text-xs">
              {t('payment.backToCart')}
            </Button>
          </Link>
        </div>
      </main>
    )
  }

  if (!orderId || orderQuery.error || !order) {
    return (
      <main className="page-container py-16 text-center max-w-md mx-auto">
        <div className="w-16 h-16 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto mb-4">
          <Icon name="error" className="text-3xl" />
        </div>
        <h1 className="text-xl font-bold text-text mb-2">{t('payment.unableLoadTitle')}</h1>
        <p className="text-sm text-text-secondary mb-6 leading-relaxed">
          {!orderId ? t('payment.noOrderDesc') : t('payment.loadFailedDesc')}
        </p>
        <div className="flex justify-center gap-3">
          <Link to={ROUTES.account.orders}>
            <Button variant="secondary" size="sm" className="text-xs">
              {t('payment.viewMyOrders')}
            </Button>
          </Link>
          {orderId && (
            <Button size="sm" className="bg-brand hover:bg-brand/90 text-white text-xs" onClick={orderQuery.reload}>
              {t('actions.retry', { ns: 'common' })}
            </Button>
          )}
        </div>
      </main>
    )
  }

  return (
    <main className="page-container py-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <nav aria-label={t('breadcrumb.aria')} className="flex items-center gap-1.5 text-xs text-text-secondary mb-4">
        <Link to={ROUTES.home} className="hover:text-action transition-colors">
          {t('nav.home', { ns: 'common' })}
        </Link>
        <Icon name="chevron_right" className="text-[14px]" />
        <button
          type="button"
          onClick={() => setConfirmCancel(true)}
          className="cursor-pointer border-0 bg-transparent p-0 text-xs text-text-secondary hover:text-action transition-colors"
        >
          {t('breadcrumb.checkout')}
        </button>
        <Icon name="chevron_right" className="text-[14px]" />
        <span className="text-text font-semibold">{t('breadcrumb.payment')}</span>
      </nav>

      {/* Stepper: click quay lại bước Review & Shipping hoặc nút back sẽ huỷ đơn tạm và đưa món về form Checkout */}
      <CheckoutSteps
        currentStep="payment"
        back={{
          label: t('payment.backToReview'),
          onClick: () => setConfirmCancel(true),
        }}
        onStepClick={{
          shipping: () => setConfirmCancel(true),
        }}
      />

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Cột trái: mã VietQR ngay trong trang + đồng hồ đếm ngược (góp ý mentor), vẫn mở được trang PayOS */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          {reviewOpen && <ReviewOrderPanel order={order} onClose={() => setReviewOpen(false)} />}
          <section aria-labelledby="payos-title" className="rounded border border-line bg-surface p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-line">
              <div className="w-10 h-10 rounded bg-brand/10 text-brand flex items-center justify-center shrink-0">
                <Icon name="qr_code_2" className="text-[22px]" />
              </div>
              <div>
                <h2 id="payos-title" className="m-0 text-base font-bold text-text">
                  {t('payment.scanTitle')}
                </h2>
                <p className="m-0 text-xs text-text-secondary">{t('payment.scanSubtitle')}</p>
              </div>
            </div>

            {link ? (
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                <div className="flex flex-col items-center gap-3">
                  <PayosQrCode value={link.qrCode} label={t('payment.qrAlt', { amount: formatVND(link.amount) })} />
                  <div
                    role="timer"
                    aria-label={t('payment.timeLeftAria')}
                    className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-sm ${
                      remainingSeconds <= 120 ? 'border-danger/30 bg-danger/5 text-danger' : 'border-amber-500/20 bg-amber-500/10 text-amber-800'
                    }`}
                  >
                    <Icon name="timer" className="text-[18px]" />
                    <span>{t('payment.expiresIn')}</span>
                    <span className="tabular-nums font-bold tracking-wider">{formatCountdown(remainingSeconds)}</span>
                  </div>
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-4">
                  <p className="m-0 flex items-baseline justify-between gap-3 border-b border-line pb-3">
                    <span className="text-sm text-text-secondary">{t('payment.amount')}</span>
                    <span className="text-2xl font-bold text-price-red tabular-nums">{formatVND(link.amount)}</span>
                  </p>
                  <ol className="m-0 space-y-2 pl-0 list-none text-sm text-text-secondary">
                    {PAY_STEP_KEYS.map((stepKey, i) => (
                      <li key={stepKey} className="flex gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-surface-container text-text text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {i + 1}
                        </span>
                        <span>{t(`payment.steps.${stepKey}`)}</span>
                      </li>
                    ))}
                  </ol>
                  <p role="status" className="m-0 flex items-center gap-1.5 text-xs text-text-secondary">
                    <Icon name="autorenew" className="text-[16px] animate-spin" />
                    {t('payment.waitingTransfer')}
                  </p>
                  <Button type="button" variant="secondary" className="w-full sm:w-auto" disabled={leaving} onClick={openPayosPage}>
                    <Icon name="open_in_new" className="text-[18px]" />
                    {leaving ? t('payment.openingPayos') : t('payment.openPayosPage')}
                  </Button>
                </div>
              </div>
            ) : linkQuery.error ? (
              <div role="alert" className="flex flex-col items-center gap-3 py-6 text-center">
                <Icon name="error" className="text-[32px] text-danger" />
                <p className="m-0 max-w-sm text-sm text-text-secondary">
                  {t('payment.qrLoadErrorPrefix')} {toApiError(linkQuery.error).message}
                </p>
                <Button type="button" size="sm" onClick={linkQuery.reload}>
                  {t('actions.retry', { ns: 'common' })}
                </Button>
              </div>
            ) : (
              <div role="status" className="flex flex-col items-center gap-3 py-6 text-sm text-text-secondary">
                <div aria-hidden className="size-[220px] animate-pulse rounded bg-canvas" />
                {t('payment.preparingQr')}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Order Summary & Countdown */}
        <div className="lg:col-span-4">
          <aside className="sticky top-20 rounded border border-line bg-surface p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h2 className="text-base font-bold text-text">{t('payment.detailsTitle')}</h2>
              <span className="text-xs text-text-secondary tabular-nums">
                {order?.orderCode}
              </span>
            </div>

            <p className="m-0 flex items-center gap-1.5 text-xs text-text-secondary">
              <Icon name="lock_clock" className="text-[16px] text-amber-600" />
              {t('payment.holdNote')}
            </p>

            {order?.source === 'AUCTION' && (
              <p className="m-0 flex items-center gap-1.5 text-xs text-text-secondary">
                <Icon name="lock" className="text-[16px] text-amber-600 shrink-0" />
                {t('payment.auctionCoinLocked')}
              </p>
            )}

            {coinDiscountAmount > 0 && (
              <div className="flex justify-between items-center text-xs text-success pt-1">
                <span>{t('payment.coinDiscount')}</span>
                <span className="font-semibold tabular-nums">−{formatVND(coinDiscountAmount)}</span>
              </div>
            )}

            {/* Total Display */}
            <div className="py-2 border-b border-line flex justify-between items-baseline">
              <div>
                <span className="text-sm font-bold text-text block">{t('payment.totalToPay')}</span>
                <span className="text-[11px] text-text-secondary">{t('payment.includingTaxes')}</span>
              </div>
              <span className="text-2xl font-bold text-price-red tabular-nums">
                {formatVND(payableAmount)}
              </span>
            </div>

            {/* Đơn đã tạo: để thanh toán sau ở trang đơn (vẫn giữ hàng tới hết 15 phút) */}
            <Link to={ROUTES.account.order(order?.orderCode ?? orderId)} className="flex items-center justify-center gap-1 text-xs font-semibold text-text-secondary hover:text-action">
              <Icon name="schedule" className="text-[16px]" />
              {t('payment.payLater')}
            </Link>

            {/* Trust Badges */}
            <div className="pt-2 space-y-2 text-[11px] text-text-secondary">
              <div className="flex items-center gap-2">
                <Icon name="lock" className="text-success text-[14px]" />
                <span>{t('payment.paidOnPayos')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Icon name="security" className="text-brand text-[14px]" />
                <span>{t('payment.escrowGuaranteed')}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t('payment.confirmCancelTitle')}
        description={t('payment.confirmCancelDesc')}
        confirmLabel={isCancelling ? t('payment.returning') : t('payment.cancelAndEdit')}
        onConfirm={cancelAndReturnToCheckout}
      />
    </main>
  )
}
