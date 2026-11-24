import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { isSampleData, ordersApi, toApiError } from '@/api'
import AccountSidebar from '@/components/account/AccountSidebar'
import Breadcrumb from '@/components/common/Breadcrumb'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import { OrderItemRow, OrderStatusPill, PaymentHoldBanner, PayNowButton } from '@/components/orders/OrderParts'
import { Button } from '@/components/ui/button'
import { formatOrderDate, isOrderStatus, ORDER_TABS } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useCart } from '@/hooks/useCart'
import { useChat } from '@/hooks/useChat'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import { resolveOrderShopId } from '@/utils/chat'
import { chatErrorText } from '@/utils/chatErrors'
import { formatMoney } from '@/utils/format'
import type { Order, Paginated } from '@/types'

const LIMIT = 10
// Đơn nhiều món: danh sách chỉ hiện vài món đầu, xem hết ở trang chi tiết
const PREVIEW_ITEMS = 3

// /account/orders (FE-303): đơn hàng của tôi, lọc theo trạng thái, phân trang. Stitch: nexus_my_orders_tracking_management.
// Tab và trang nằm trên URL (?status=PAID&page=2): F5 / Back giữ nguyên. Mỗi lần đổi tab / trang chỉ 1 request.
export default function OrdersPage() {
  const { t } = useTranslation('orders')
  const { user } = useAuth()
  const { showToast } = useToast()
  const { refresh: refreshCart } = useCart()
  const [params, setParams] = useSearchParams()
  const rawStatus = params.get('status')
  const status = isOrderStatus(rawStatus) ? rawStatus : undefined
  const page = Number(params.get('page')) || 1
  const orders = useAsync(() => ordersApi.listOrders({ status, page, limit: LIMIT }), [status, page])
  const [cancelling, setCancelling] = useState<Order | null>(null)

  if (!user) return null

  const go = (next: { status?: string; page?: number }) =>
    setParams((current) => {
      const p = new URLSearchParams(current)
      if (next.status) p.set('status', next.status)
      else if ('status' in next) p.delete('status')
      if (next.page && next.page > 1) p.set('page', String(next.page))
      else p.delete('page')
      return p
    })

  // Huỷ xong dùng luôn đơn BE trả về (hoặc tự đổi trạng thái nếu BE không trả), không GET lại danh sách.
  // Đang lọc theo trạng thái khác "Cancelled" thì đơn vừa huỷ không còn thuộc tab này: bỏ khỏi danh sách.
  const cancel = async () => {
    if (!cancelling) return
    try {
      const updated = (await ordersApi.cancelOrder(cancelling.id)) ?? { ...cancelling, status: 'CANCELLED' as const, holdExpiresAt: null }
      void refreshCart()
      orders.setData((current?: Paginated<Order>) => {
        if (!current) return current
        const items =
          status && status !== 'CANCELLED'
            ? current.items.filter((o) => o.id !== updated.id)
            : current.items.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
        return { ...current, items }
      })
      showToast({ type: 'success', title: t('list.toastCancelledTitle'), message: t('list.orderCode', { code: cancelling.orderCode }) })
    } catch (e) {
      showToast({ type: 'error', title: t('list.toastCancelFailedTitle'), message: toApiError(e).message })
      throw e
    }
  }

  const data = orders.data
  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb
        items={[
          { label: t('nav.home', { ns: 'common' }), to: ROUTES.home },
          { label: t('breadcrumb.myAccount', { ns: 'account' }), to: ROUTES.account.profile },
          { label: t('list.breadcrumb') },
        ]}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <AccountSidebar user={user} />
        <div className="flex min-w-0 flex-col gap-4">
          <header className="rounded border border-line bg-surface p-4 sm:p-6">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">{t('list.title')}</h1>
            <p className="m-0 mt-1 text-sm text-muted">{t('list.subtitle')}</p>
          </header>

          <nav aria-label={t('list.filterAria')} className="overflow-x-auto rounded border border-line bg-surface [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <ul className="m-0 flex min-w-max list-none p-0 px-2">
              {ORDER_TABS.map((tab) => {
                const active = (tab.status ?? undefined) === status
                const tabKey = (tab.status ?? 'ALL') as 'ALL' | 'PENDING_PAYMENT' | 'PAID' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'
                return (
                  <li key={tabKey}>
                    <button
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => go({ status: tab.status ?? undefined, page: 1 })}
                      className={cn(
                        '-mb-px border-b-2 px-3 py-3 text-sm whitespace-nowrap transition-colors',
                        active ? 'border-action font-semibold text-action' : 'border-transparent text-muted hover:text-ink',
                      )}
                    >
                      {t(`tabs.${tabKey}`)}
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>

          {isSampleData('orders') && <SampleDataNote subject="order" />}

          {orders.error ? (
            <SectionError error={orders.error} onRetry={orders.reload} />
          ) : !data || orders.loading ? (
            <OrderListSkeleton />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon="receipt_long"
              title={status ? t('list.emptyFilteredTitle') : t('list.emptyAllTitle')}
              description={status ? t('list.emptyFilteredDesc') : t('list.emptyAllDesc')}
              action={
                status ? (
                  <Button variant="secondary" onClick={() => go({ status: undefined, page: 1 })}>
                    {t('list.showAllOrders')}
                  </Button>
                ) : (
                  <Button asChild>
                    <Link to={ROUTES.home}>{t('list.startShopping')}</Link>
                  </Button>
                )
              }
            />
          ) : (
            <>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {data.items.map((order) => (
                  <li key={order.id}>
                    <OrderCard order={order} onCancel={() => setCancelling(order)} />
                  </li>
                ))}
              </ul>
              <Pagination meta={data.meta} onPageChange={(next) => go({ page: next })} />
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(open) => !open && setCancelling(null)}
        title={t('list.confirmCancelTitle')}
        description={
          cancelling
            ? t('list.confirmCancelDesc', { code: cancelling.orderCode, amount: formatMoney(cancelling.totalAmount) })
            : undefined
        }
        confirmLabel={t('list.cancelOrder')}
        destructive
        onConfirm={cancel}
      />
    </main>
  )
}

function OrderCard({ order, onCancel }: { order: Order; onCancel: () => void }) {
  const { t } = useTranslation('orders')
  const { user } = useAuth()
  const { openShopChat, widgetEnabled } = useChat()
  const { showToast } = useToast()
  const [openingChat, setOpeningChat] = useState(false)
  const pending = order.status === 'PENDING_PAYMENT'
  const extra = order.items.length - PREVIEW_ITEMS
  const isOwnOrder = Boolean(user && order.sellerId && order.sellerId === user.id)
  // URL theo mã đơn, không để lộ id (BE nhận cả id lẫn mã đơn)
  const detailHref = ROUTES.account.order(order.orderCode)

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
    <article className="overflow-hidden rounded border border-line bg-surface">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-canvas/60 px-4 py-2.5 text-[13px]">
        <Link to={detailHref} className="font-semibold text-ink hover:text-action">
          {t('list.orderCode', { code: order.orderCode })}
        </Link>
        <span className="text-muted">{t('list.placedAt', { date: formatOrderDate(order.createdAt) })}</span>
        {order.shopName && (
          <span className="text-muted">
            {t('list.seller')} <span className="font-medium text-ink">{order.shopName}</span>
          </span>
        )}
        <OrderStatusPill status={order.status} className="ml-auto" />
      </header>

      {pending && <PaymentHoldBanner holdExpiresAt={order.holdExpiresAt} className="border-b border-line" />}

      {order.items.length > 0 ? (
        <ul className="m-0 list-none divide-y divide-line p-4">
          {order.items.slice(0, PREVIEW_ITEMS).map((item) => (
            <OrderItemRow key={item.id} item={item} compact />
          ))}
        </ul>
      ) : (
        // BE không kèm danh sách món trong danh sách đơn: chỉ báo số món, xem đủ ở trang chi tiết
        <p className="m-0 p-4 text-sm text-muted">
          {t('list.itemCount', { count: order.itemsCount })} ·{' '}
          <Link to={detailHref} className="text-action hover:underline">
            {t('list.seeItems')}
          </Link>
        </p>
      )}
      {extra > 0 && (
        <p className="m-0 -mt-1 px-4 pb-3 text-[13px]">
          <Link to={detailHref} className="text-action hover:underline">
            {t('list.moreItems', { count: extra })}
          </Link>
        </p>
      )}

      <footer className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
        <p className="m-0 text-[13px] text-muted">
          {order.paymentMethod ? t(`paymentMethod.${order.paymentMethod}`) : ''}
        </p>
        <p className="m-0 ml-auto flex items-baseline gap-2">
          <span className="text-[13px] text-muted">{t('list.orderTotal')}</span>
          <strong className="text-lg font-bold text-price tabular-nums">{formatMoney(order.totalAmount)}</strong>
        </p>
        <div className="flex w-full flex-wrap justify-end gap-2">
          {widgetEnabled && !isOwnOrder && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleChatWithShop()}
              disabled={openingChat}
              className="border-action text-action gap-1.5"
            >
              <Icon name="chat" className="text-[16px]" />
              {t('list.chatWithShop')}
            </Button>
          )}
          <Button asChild variant="secondary" size="sm">
            <Link to={detailHref}>{t('list.viewDetails')}</Link>
          </Button>
          {pending && (
            <Button variant="secondary" size="sm" onClick={onCancel}>
              {t('list.cancelOrder')}
            </Button>
          )}
          {pending && order.paymentMethod !== 'COD' && <PayNowButton order={order} />}
        </div>
      </footer>
    </article>
  )
}

function OrderListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded border border-line bg-surface p-4">
          <div className="skeleton h-4 w-1/2" />
          <div className="flex gap-3">
            <div className="skeleton size-16" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="skeleton h-3.5" />
              <div className="skeleton h-3.5 w-2/3" />
            </div>
          </div>
          <div className="skeleton ml-auto h-8 w-40" />
        </div>
      ))}
    </div>
  )
}
