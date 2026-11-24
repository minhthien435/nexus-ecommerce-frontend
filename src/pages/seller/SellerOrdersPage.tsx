import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { sellerOrdersApi, toApiError } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import Pagination from '@/components/common/Pagination'
import { OrderStatusPill } from '@/components/orders/OrderParts'
import ShipOrderModal from '@/components/seller/ShipOrderModal'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { formatOrderDate, SELLER_ORDER_TABS } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type {
  OrderStatus,
  SellerOrderLine,
  SellerOrderStatus,
  SellerOrderStatusUpdate,
  SellerOrderSummary,
} from '@/types'
import { formatMoney } from '@/utils/format'

const LIMIT = 10

function formatAttributes(attrs: Record<string, string> | null): string {
  if (!attrs) return ''
  return Object.entries(attrs)
    .map(([key, val]) => `${key}: ${val}`)
    .join(' · ')
}

/**
 * FE-FAST-02: Trang danh sách đơn hàng của Shop (/seller/orders) (Thảo).
 *
 * Cho phép Seller:
 * - Lọc theo các tab: All, Awaiting confirmation (PAID), Processing, Shipped, Delivered, Cancelled
 * - Xem tóm tắt từng đơn: mã đơn, ngày đặt, người nhận, các món, tổng tiền
 * - Bấm Confirm order nhanh cho đơn PAID -> chuyển sang PROCESSING tại chỗ
 * - Bấm Ship order cho đơn PROCESSING -> mở ShipOrderModal (FE-FAST-04)
 * - Mỗi thao tác chỉ 1 request, dồn update trực tiếp vào state mà không re-fetch.
 */
export default function SellerOrdersPage() {
  const { t } = useTranslation('seller')
  const { showToast } = useToast()
  const [params, setParams] = useSearchParams()

  // Lưu tab trạng thái và trang trên URL query
  const rawStatus = params.get('status')
  const activeStatus: SellerOrderStatus | undefined =
    rawStatus && ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].includes(rawStatus)
      ? (rawStatus as SellerOrderStatus)
      : undefined

  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1)

  // Quản lý đơn đang xử lý Confirm hoặc Ship
  const [busyConfirmId, setBusyConfirmId] = useState<string | null>(null)
  const [shippingOrder, setShippingOrder] = useState<SellerOrderSummary | null>(null)

  // Gọi GET /commerce/seller/orders?page&limit&status
  const { data, loading, error, setData } = useAsync(
    () =>
      sellerOrdersApi.listOrders({
        status: activeStatus,
        page,
        limit: LIMIT,
      }),
    [activeStatus, page],
  )

  const updateParams = (patch: { status?: string | null; page?: number }) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if ('status' in patch) {
        if (patch.status) next.set('status', patch.status)
        else next.delete('status')
        // Đổi tab thì luôn reset về trang 1
        next.delete('page')
      }
      if ('page' in patch) {
        if (patch.page && patch.page > 1) next.set('page', String(patch.page))
        else next.delete('page')
      }
      return next
    })
  }

  /**
   * Cập nhật trạng thái đơn hàng trực tiếp tại chỗ (in-place)
   * Không gọi lại listOrders, đúng quy chuẩn "Một request mỗi thao tác".
   */
  const handleUpdateOrderStatus = (orderId: string, nextStatus: OrderStatus) => {
    setData((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        items: prev.items.map((item) =>
          item.id === orderId ? { ...item, status: nextStatus } : item,
        ),
      }
    })
  }

  /**
   * Xử lý xác nhận đơn hàng (PAID -> PROCESSING)
   * Gửi 1 request PATCH /commerce/seller/orders/:id/confirm
   */
  const handleConfirmOrder = async (order: SellerOrderSummary) => {
    if (busyConfirmId) return
    setBusyConfirmId(order.id)

    try {
      const result = await sellerOrdersApi.confirmOrder(order.id)
      showToast({
        type: 'success',
        title: t('orders.toast.confirmSuccessTitle'),
        message: t('orders.toast.confirmSuccessMsg', { code: order.orderCode }),
      })
      // Cập nhật trạng thái tại chỗ
      handleUpdateOrderStatus(order.id, result.status)
    } catch (err) {
      const apiErr = toApiError(err)
      showToast({
        type: 'error',
        title: t('orders.toast.confirmErrorTitle'),
        message: apiErr.message || t('orders.toast.confirmErrorFallback'),
      })
    } finally {
      setBusyConfirmId(null)
    }
  }

  /**
   * Xử lý sau khi bàn giao bưu cục thành công từ ShipOrderModal
   */
  const handleShippedSuccess = (result: SellerOrderStatusUpdate) => {
    handleUpdateOrderStatus(result.orderId, result.status)
    setShippingOrder(null)
  }

  const items = data?.items ?? []
  const meta = data?.meta

  return (
    <div className="space-y-6 pb-12">
      {/* Header trang */}
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-xl font-bold tracking-tight text-ink sm:text-2xl">
          {t('orders.title')}
        </h1>
        <p className="m-0 text-xs sm:text-sm text-muted">
          {t('orders.subtitle')}
        </p>
      </div>

      {/* Tabs trạng thái (All · Awaiting confirmation · Processing · Shipped · Delivered · Cancelled) */}
      <div className="border-b border-line">
        <div className="flex gap-2 overflow-x-auto pb-px scrollbar-none">
          {SELLER_ORDER_TABS.map((tab) => {
            const isSelected = activeStatus === (tab.status ?? undefined)
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => updateParams({ status: tab.status })}
                className={cn(
                  'cursor-pointer whitespace-nowrap border-b-2 px-3 py-2.5 text-xs sm:text-sm font-medium transition-colors',
                  isSelected
                    ? 'border-action text-action font-semibold'
                    : 'border-transparent text-muted hover:border-line hover:text-ink',
                )}
              >
                {t(`orders.tabs.${tab.status ?? 'ALL'}` as never)}
              </button>
            )
          })}
        </div>
      </div>

      {/* Danh sách đơn hàng */}
      {loading ? (
        <div className="flex justify-center py-16">
          <NexusLoader />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-line bg-surface p-8 text-center">
          <Icon name="error" className="mx-auto text-3xl text-destructive" />
          <p className="mt-2 text-sm font-medium text-destructive">{t('orders.loadFailed')}</p>
          <p className="text-xs text-muted">{toApiError(error).message}</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => updateParams({})}
            className="mt-4"
          >
            {t('orders.retry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-8">
          <EmptyState
            icon="receipt_long"
            title={t('orders.emptyTitle')}
            description={
              activeStatus
                ? t('orders.emptyFilteredDesc', {
                    status: t(`orders.tabs.${activeStatus}` as never),
                  })
                : t('orders.emptyAllDesc')
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((order) => (
            <article
              key={order.id}
              className="rounded-xl border border-line bg-surface p-4 sm:p-5 shadow-2xs space-y-4 transition-all hover:border-line/80"
            >
              {/* 1. Header thẻ đơn: Mã đơn, ngày đặt, thanh toán, badge trạng thái */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 pb-3">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm">
                  <span className="font-mono font-bold text-ink">
                    #{order.orderCode}
                  </span>
                  <span className="text-muted">•</span>
                  <span className="text-muted">
                    {formatOrderDate(order.createdAt)}
                  </span>
                  {order.paymentMethod && (
                    <>
                      <span className="text-muted">•</span>
                      <span className="inline-flex items-center gap-1 rounded bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink border border-line">
                        <Icon
                          name={order.paymentMethod === 'PAYOS' ? 'qr_code_2' : 'payments'}
                          className="text-xs"
                        />
                        {order.paymentMethod === 'PAYOS'
                          ? 'VietQR (PayOS)'
                          : t(`orders.paymentMethods.${order.paymentMethod}` as never, {
                              defaultValue: order.paymentMethod,
                            })}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <OrderStatusPill status={order.status} />
                </div>
              </div>

              {/* 2. Thông tin người nhận */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted bg-canvas/60 rounded-lg p-2.5 border border-line/40">
                <div className="flex items-center gap-1.5 text-ink font-medium">
                  <Icon name="person" className="text-[16px] text-muted shrink-0" />
                  <span>{order.buyerName || t('orders.buyerFallback')}</span>
                </div>
                {order.buyerPhone && (
                  <div className="flex items-center gap-1.5">
                    <Icon name="call" className="text-[16px] text-muted shrink-0" />
                    <span className="font-mono">{order.buyerPhone}</span>
                  </div>
                )}
              </div>

              {/* 3. Danh sách tóm tắt các sản phẩm trong đơn */}
              <ul className="divide-y divide-line/40 list-none m-0 p-0">
                {order.itemsSummary.map((line: SellerOrderLine, idx) => (
                  <li key={idx} className="flex gap-3 py-2.5 first:pt-0 last:pb-0">
                    <img
                      src={line.imageUrl || FALLBACK_PRODUCT_IMAGE}
                      alt={line.productName}
                      loading="lazy"
                      className="size-14 shrink-0 rounded border border-line bg-white object-cover"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) {
                          e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                        }
                      }}
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
                      <p className="m-0 line-clamp-1 text-xs sm:text-sm font-medium text-ink">
                        {line.productName}
                      </p>
                      {line.skuAttributes && (
                        <p className="m-0 text-[11px] text-muted">
                          {formatAttributes(line.skuAttributes)}
                        </p>
                      )}
                      <p className="m-0 text-xs text-muted tabular-nums">
                        {t('orders.qtyPrice', { qty: line.quantity, price: formatMoney(line.unitPrice) })}
                      </p>
                    </div>
                    <div className="self-center text-right shrink-0">
                      <span className="text-xs sm:text-sm font-semibold text-ink tabular-nums">
                        {formatMoney(line.quantity * line.unitPrice)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>

              {/* 4. Footer thẻ: Tổng tiền + Nút hành động */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-3">
                <div className="space-y-0.5">
                  <div className="text-xs text-muted">
                    {t('orders.totalItems', { count: order.itemCount })}
                    {order.shippingFee > 0 && ` ${t('orders.inclShipping')}`}
                  </div>
                  <div className="text-base sm:text-lg font-bold text-price tabular-nums">
                    {formatMoney(order.totalAmount)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Nút xem chi tiết đơn hàng */}
                  <Button asChild variant="secondary" size="sm" className="h-8 sm:h-9 text-xs font-semibold">
                    <Link to={ROUTES.sellerOrder(order.orderCode)}>
                      {t('orders.orderDetail')}
                    </Link>
                  </Button>

                  {/* Nút Confirm Order (khi ở trạng thái PAID) */}
                  {order.status === 'PAID' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleConfirmOrder(order)}
                      disabled={busyConfirmId === order.id}
                      className="h-8 sm:h-9 text-xs font-semibold"
                    >
                      {busyConfirmId === order.id ? (
                        <>
                          <Icon name="progress_activity" className="text-[16px] animate-spin" />
                          {t('orders.confirming')}
                        </>
                      ) : (
                        <>
                          <Icon name="check_circle" className="text-[16px]" />
                          {t('orders.confirmOrder')}
                        </>
                      )}
                    </Button>
                  )}

                  {/* Nút Ship Order (khi ở trạng thái PROCESSING) */}
                  {order.status === 'PROCESSING' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setShippingOrder(order)}
                      className="h-8 sm:h-9 text-xs font-semibold bg-tertiary hover:bg-tertiary/90 text-white"
                    >
                      <Icon name="local_shipping" className="text-[16px]" />
                      {t('orders.shipOrder')}
                    </Button>
                  )}
                </div>
              </div>
            </article>
          ))}

          {/* Phân trang */}
          {meta && meta.totalPages > 1 && (
            <div className="flex justify-center pt-4">
              <Pagination
                meta={meta}
                onPageChange={(p) => updateParams({ page: p })}
              />
            </div>
          )}
        </div>
      )}

      {/* Hộp thoại ShipOrderModal dùng chung (FE-FAST-04) */}
      <ShipOrderModal
        open={Boolean(shippingOrder)}
        order={shippingOrder}
        onOpenChange={(open) => {
          if (!open) setShippingOrder(null)
        }}
        onShipped={handleShippedSuccess}
      />
    </div>
  )
}
