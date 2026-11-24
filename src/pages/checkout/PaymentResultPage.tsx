import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { ordersApi } from '@/api'
import CheckoutSteps from '@/components/checkout/CheckoutSteps'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import type { Order } from '@/types'
import { orderIdOfPayosCode } from '@/utils/payosReturn'

type ResultStatus = 'SUCCESS' | 'FAILED' | 'PENDING'

// PayOS báo "PAID" ngay khi đưa người dùng quay về, nhưng đơn chỉ thành PAID khi webhook tới BE (có lúc trễ vài phút).
// Hỏi lại BE giãn dần, tổng khoảng 2 phút; hết lượt thì người mua tự bấm "Refresh status"
const POLL_DELAYS_MS = [3000, 3000, 5000, 5000, 10_000, 10_000, 15_000, 15_000, 20_000, 30_000]

/** Trạng thái thật lấy từ đơn trên BE. URL của PayOS chỉ để biết người mua đã bấm huỷ trên trang PayOS */
function resultOf(order: Order, payosCancelled: boolean): ResultStatus {
  if (order.status === 'CANCELLED') return 'FAILED'
  if (order.status !== 'PENDING_PAYMENT') return 'SUCCESS'
  return payosCancelled ? 'FAILED' : 'PENDING'
}

// 2 cách tới trang này: COD (?paymentMethod=COD&orderId=…) và PayOS quay về
// (/checkout/payment-result?code=00&id=…&cancel=false|true&status=PAID|CANCELLED|PENDING|PROCESSING&orderCode=…)
export default function PaymentResultPage() {
  const { t } = useTranslation('checkout')
  const { t: tOrders } = useTranslation('orders')
  const [searchParams] = useSearchParams()

  const payosCode = searchParams.get('orderCode')
  const isPayosReturn = payosCode !== null
  const payosCancelled = searchParams.get('cancel') === 'true' || searchParams.get('status') === 'CANCELLED'
  // PayOS không trả id đơn của Nexus: lấy từ orderCode đã ghi nhớ trước khi chuyển sang PayOS
  const orderId = searchParams.get('orderId') || orderIdOfPayosCode(payosCode) || ''

  const orderQuery = useAsync(() => (orderId ? ordersApi.getOrder(orderId) : Promise.resolve(null)), [orderId])
  const order = orderQuery.data ?? null
  const [polls, setPolls] = useState(0)

  // Có đơn thì theo trạng thái trên BE. Không biết đơn nào (mở ở máy khác) thì không tự báo thành công
  let effectiveStatus: ResultStatus = 'SUCCESS'
  if (order) {
    effectiveStatus = resultOf(order, payosCancelled)
  } else if (payosCancelled) {
    effectiveStatus = 'FAILED'
  } else if (orderId || isPayosReturn) {
    effectiveStatus = 'PENDING'
  }

  const shouldPoll = effectiveStatus === 'PENDING' && !!order && isPayosReturn && polls < POLL_DELAYS_MS.length
  const stillWaiting = effectiveStatus === 'PENDING' && !!order && isPayosReturn && !shouldPoll
  const { reload } = orderQuery
  useEffect(() => {
    if (!shouldPoll || orderQuery.loading) return undefined
    const timer = setTimeout(() => {
      setPolls((n) => n + 1)
      reload()
    }, POLL_DELAYS_MS[polls])
    return () => clearTimeout(timer)
  }, [shouldPoll, orderQuery.loading, reload, polls])

  // Hỏi lại ngay và bắt đầu lại lượt chờ
  const refreshStatus = () => {
    setPolls(0)
    reload()
  }

  const paymentMethod = order?.paymentMethod ?? (searchParams.get('paymentMethod') === 'COD' ? 'COD' : 'PAYOS')
  const isCOD = paymentMethod === 'COD'
  const canRetry = order?.status === 'PENDING_PAYMENT'

  if (orderId && !order && orderQuery.loading) {
    return (
      <main className="page-container py-16">
        <NexusLoader fullScreen />
      </main>
    )
  }

  return (
    <main className="page-container py-6 sm:py-8 max-w-4xl mx-auto">
      {/* Breadcrumb Navigation */}
      <nav aria-label={t('breadcrumb.aria')} className="flex items-center gap-1.5 text-xs text-text-secondary mb-4">
        <Link to={ROUTES.home} className="hover:text-action transition-colors">
          {t('nav.home', { ns: 'common' })}
        </Link>
        <Icon name="chevron_right" className="text-[14px]" />
        <Link to={ROUTES.checkout} className="hover:text-action transition-colors">
          {t('breadcrumb.checkout')}
        </Link>
        <Icon name="chevron_right" className="text-[14px]" />
        <span className="text-text font-semibold">{t('breadcrumb.paymentResult')}</span>
      </nav>

      {/* Stepper */}
      <CheckoutSteps currentStep="confirmation" complete={effectiveStatus === 'SUCCESS'} />

      {/* Main Status Showcase Card */}
      <div className="rounded border border-line bg-surface p-6 sm:p-10 shadow-2xs text-center mb-8">
        {effectiveStatus === 'SUCCESS' && (
          <div className="space-y-4 max-w-lg mx-auto">
            {/* Green Icon Circle */}
            <div className="w-16 h-16 rounded-full bg-success/10 text-success border-2 border-success flex items-center justify-center mx-auto mb-2 shadow-xs">
              <Icon name="check" className="text-3xl font-bold" />
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-text">
              {isCOD ? t('result.codSuccessTitle') : t('result.payosSuccessTitle')}
            </h1>

            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              {isCOD ? t('result.codSuccessDesc') : t('result.payosSuccessDesc')}
            </p>

            {/* Details Table */}
            <div className="p-4 rounded bg-surface-container-low border border-line text-left text-xs space-y-2">
              <div className="flex justify-between items-center py-1 border-b border-line">
                <span className="text-text-secondary">{t('result.paymentMethod')}</span>
                <span className="font-semibold text-text">{tOrders(`paymentMethod.${paymentMethod}`)}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-line">
                <span className="text-text-secondary">{t('result.referenceCode')}</span>
                <span className="tabular-nums font-semibold text-text">
                  {order?.orderCode || orderId}
                </span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-text-secondary">{t('result.escrowStatus')}</span>
                <span className="text-success font-semibold flex items-center gap-1">
                  <Icon name="verified_user" className="text-[14px]" />
                  {t('result.protected')}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to={ROUTES.account.orders} className="w-full sm:w-auto">
                <Button className="w-full sm:w-auto px-6 py-2.5 bg-action hover:bg-action/90 text-white font-semibold text-xs tracking-wide uppercase">
                  {t('result.viewMyOrders')}
                </Button>
              </Link>
              <Link to={ROUTES.home} className="w-full sm:w-auto">
                <Button variant="secondary" className="w-full sm:w-auto px-6 py-2.5 text-xs font-semibold">
                  {t('result.continueShopping')}
                </Button>
              </Link>
            </div>
          </div>
        )}

        {effectiveStatus === 'FAILED' && (
          <div className="space-y-4 max-w-lg mx-auto">
            {/* Red Icon Circle */}
            <div className="w-16 h-16 rounded-full bg-danger/10 text-danger border-2 border-danger flex items-center justify-center mx-auto mb-2 shadow-xs">
              <Icon name="close" className="text-3xl font-bold" />
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-text">
              {canRetry ? t('result.cancelledTitle') : t('result.notCompletedTitle')}
            </h1>

            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              {canRetry ? t('result.cancelledDesc') : t('result.notCompletedDesc')}
            </p>

            <div className="p-3.5 rounded bg-danger/5 border border-danger/20 text-xs text-danger text-left">
              <strong>{t('result.tipLabel')}</strong> {canRetry ? t('result.tipRetry') : t('result.tipCheckoutAgain')}
            </div>

            {/* Action Buttons */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
              {canRetry && (
                <Link to={`${ROUTES.checkoutPayment}?orderId=${encodeURIComponent(orderId)}`} className="w-full sm:w-auto">
                  <Button className="w-full sm:w-auto px-6 py-2.5 bg-action hover:bg-action/90 text-white font-semibold text-xs tracking-wide uppercase">
                    {t('result.retryPayment')}
                  </Button>
                </Link>
              )}
              <Link to={ROUTES.cart} className="w-full sm:w-auto">
                <Button variant="secondary" className="w-full sm:w-auto px-6 py-2.5 text-xs font-semibold">
                  {t('result.returnToCart')}
                </Button>
              </Link>
            </div>
          </div>
        )}

        {effectiveStatus === 'PENDING' && (
          <div className="space-y-4 max-w-lg mx-auto">
            {/* Amber Icon Circle */}
            <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-600 border-2 border-amber-500 flex items-center justify-center mx-auto mb-2 shadow-xs">
              <Icon name="hourglass_top" className="text-3xl animate-pulse" />
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-text">
              {t('result.pendingTitle')}
            </h1>

            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              {order ? t('result.pendingWithOrder') : t('result.pendingWithoutOrder')}
            </p>

            {shouldPoll && (
              <p role="status" className="m-0 flex items-center justify-center gap-1.5 text-xs text-text-secondary">
                <Icon name="autorenew" className="text-[16px] animate-spin" />
                {t('result.checkingBank')}
              </p>
            )}

            {/* Hết lượt tự hỏi: dặn không chuyển lần 2 (webhook có thể tới trễ) */}
            {stillWaiting && (
              <div role="status" className="p-3.5 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-ink text-left space-y-1">
                <p className="m-0 font-semibold">{t('result.takingLongerTitle')}</p>
                <p className="m-0 leading-relaxed">
                  {t('result.takingLongerPrefix')}{' '}
                  <strong className="tabular-nums">{order?.orderCode}</strong>
                  {t('result.takingLongerSuffix')}
                </p>
              </div>
            )}

            <div className="pt-4 flex justify-center gap-3">
              {canRetry && !isPayosReturn && (
                <Link to={`${ROUTES.checkoutPayment}?orderId=${encodeURIComponent(orderId)}`}>
                  <Button variant="secondary" className="px-6 py-2.5 text-xs font-semibold">
                    {t('result.goToPayment')}
                  </Button>
                </Link>
              )}
              {stillWaiting && (
                <Button variant="secondary" className="px-6 py-2.5 text-xs font-semibold" disabled={orderQuery.loading} onClick={refreshStatus}>
                  <Icon name="autorenew" className="text-[16px]" />
                  {t('result.refreshStatus')}
                </Button>
              )}
              <Link to={order?.orderCode || orderId ? ROUTES.account.order(order?.orderCode ?? orderId!) : ROUTES.account.orders}>
                <Button className="px-6 py-2.5 bg-brand hover:bg-brand/90 text-white font-semibold text-xs tracking-wide uppercase">
                  {t('result.checkOrderStatus')}
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Frequently Asked Questions (FAQ) Section - Stitch Design */}
      <section className="rounded border border-line bg-surface p-6 shadow-2xs">
        <h2 className="text-sm font-bold text-text flex items-center gap-2 mb-4 pb-2 border-b border-line">
          <Icon name="help" className="text-brand text-base" />
          <span>{t('result.faqTitle')}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-text-secondary">
          <div>
            <h3 className="font-semibold text-text mb-1">{t('result.faq1Q')}</h3>
            <p className="leading-relaxed">{t('result.faq1A')}</p>
          </div>
          <div>
            <h3 className="font-semibold text-text mb-1">{t('result.faq2Q')}</h3>
            <p className="leading-relaxed">{t('result.faq2A')}</p>
          </div>
          <div>
            <h3 className="font-semibold text-text mb-1">{t('result.faq3Q')}</h3>
            <p className="leading-relaxed">{t('result.faq3A')}</p>
          </div>
        </div>
      </section>
    </main>
  )
}
