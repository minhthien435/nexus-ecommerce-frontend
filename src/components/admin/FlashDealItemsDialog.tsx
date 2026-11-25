import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Ban,
  Loader2,
  Package,
  Pause,
  Percent,
  Play,
  Plus,
  Search,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import { adminApi, catalogApi, toApiError } from '@/api'
import TonePill from '@/components/admin/TonePill'
import { SectionError } from '@/components/common/Section'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { formatOrderDate } from '@/constants/orders'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type {
  AdminFlashDealCampaignDetail,
  AdminFlashDealItem,
  Product,
  ProductDetail,
  ProductSku,
} from '@/types'
import {
  canCancelCampaign,
  canManageCampaignItems,
  FLASH_DEAL_DEFAULT_MAX_PER_BUYER,
  flashDealDiscountPercent,
  flashDealStatusMeta,
  formatCampaignDuration,
  validateFlashDealItem,
  type FlashDealItemErrors,
} from '@/utils/adminFlashDeals'
import { dealSoldPercent } from '@/utils/flashDeal'
import { formatMoney } from '@/utils/format'

interface FlashDealItemsDialogProps {
  campaignId: string | null
  onOpenChange: (open: boolean) => void
  onChanged: () => void
  onRequestCancel: (campaign: AdminFlashDealCampaignDetail) => void
}

function skuLabel(sku: ProductSku): string {
  const attrs = Object.values(sku.attributes ?? {})
    .filter((v) => v && v.trim().toLowerCase() !== 'default')
    .join(' / ')
  return attrs ? `${sku.skuCode} · ${attrs}` : sku.skuCode
}

function regularPriceOfSku(sku: ProductSku): number {
  return sku.originalPrice && sku.originalPrice > sku.price ? sku.originalPrice : sku.price
}

export default function FlashDealItemsDialog({
  campaignId,
  onOpenChange,
  onChanged,
  onRequestCancel,
}: FlashDealItemsDialogProps) {
  return (
    <Dialog open={Boolean(campaignId)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
        {campaignId && (
          <ItemsManager
            key={campaignId}
            campaignId={campaignId}
            onChanged={onChanged}
            onRequestCancel={onRequestCancel}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ItemsManager({
  campaignId,
  onChanged,
  onRequestCancel,
}: {
  campaignId: string
  onChanged: () => void
  onRequestCancel: (campaign: AdminFlashDealCampaignDetail) => void
}) {
  const { t } = useTranslation('admin')
  const { showToast } = useToast()
  const detailQuery = useAsync(() => adminApi.getAdminFlashDeal(campaignId), [campaignId])
  const detail = detailQuery.data ?? null

  // Product search + SKU selection state
  const [searchTerm, setSearchTerm] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<Product[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [loadingProduct, setLoadingProduct] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<ProductDetail | null>(null)
  const [selectedSkuId, setSelectedSkuId] = useState('')
  const [flashPriceInput, setFlashPriceInput] = useState('')
  const [quotaInput, setQuotaInput] = useState('')
  const [maxPerBuyerInput, setMaxPerBuyerInput] = useState(String(FLASH_DEAL_DEFAULT_MAX_PER_BUYER))
  const [addErrors, setAddErrors] = useState<FlashDealItemErrors>({})
  const [addingItem, setAddingItem] = useState(false)

  // Pause / Resume / xoá SKU. Admin không sửa giá, suất, giới hạn mỗi người: những thứ đó do seller quyết lúc đăng ký
  const [busyItemId, setBusyItemId] = useState<string | null>(null)

  const handleSearchProducts = async (event: FormEvent) => {
    event.preventDefault()
    const q = searchTerm.trim()
    setSearching(true)
    setHasSearched(true)
    try {
      const page = await catalogApi.searchProducts({ keyword: q || undefined, limit: 8 })
      setSearchResults(page.items)
    } catch (err) {
      showToast({ type: 'error', title: t('flashItems.searchFailed'), message: toApiError(err).message })
    } finally {
      setSearching(false)
    }
  }

  const pickProduct = async (product: Product) => {
    setLoadingProduct(true)
    setAddErrors({})
    try {
      const full = await catalogApi.getProductBySlug(product.slug)
      setSelectedProduct(full)
      const firstSku = full.skus.find((s) => s.availableQuantity > 0) ?? full.skus[0]
      if (firstSku) {
        const reg = regularPriceOfSku(firstSku)
        setSelectedSkuId(firstSku.id)
        setFlashPriceInput(String(Math.max(1_000, Math.round(reg * 0.8))))
        setQuotaInput(String(Math.min(Math.max(1, firstSku.availableQuantity), 10)))
        setMaxPerBuyerInput(String(Math.min(FLASH_DEAL_DEFAULT_MAX_PER_BUYER, Math.max(1, firstSku.availableQuantity))))
      } else {
        setSelectedSkuId('')
        setFlashPriceInput('')
        setQuotaInput('')
      }
    } catch (err) {
      showToast({ type: 'error', title: t('flashItems.loadFailed'), message: toApiError(err).message })
    } finally {
      setLoadingProduct(false)
    }
  }

  const selectedSku = selectedProduct?.skus.find((s) => s.id === selectedSkuId) ?? null
  const selectedRegularPrice = selectedSku ? regularPriceOfSku(selectedSku) : 0
  const parsedAddPrice = Number(flashPriceInput)
  const addDiscountPct =
    selectedSku && Number.isFinite(parsedAddPrice) && parsedAddPrice > 0
      ? flashDealDiscountPercent(parsedAddPrice, selectedRegularPrice)
      : 0

  const handleSelectSku = (skuId: string) => {
    setSelectedSkuId(skuId)
    setAddErrors({})
    const sku = selectedProduct?.skus.find((s) => s.id === skuId)
    if (!sku) return
    const reg = regularPriceOfSku(sku)
    setFlashPriceInput(String(Math.max(1_000, Math.round(reg * 0.8))))
    setQuotaInput(String(Math.min(Math.max(1, sku.availableQuantity), 10)))
    setMaxPerBuyerInput(String(Math.min(FLASH_DEAL_DEFAULT_MAX_PER_BUYER, Math.max(1, sku.availableQuantity))))
  }

  const handleAddSku = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedSku || addingItem) return

    const flashPrice = Number(flashPriceInput)
    const quotaQty = Number(quotaInput)
    const maxPerBuyer = Number(maxPerBuyerInput)
    const validation = validateFlashDealItem({
      flashPrice,
      regularPrice: selectedRegularPrice,
      quotaQty,
      availableQty: selectedSku.availableQuantity,
      maxPerBuyer,
    })
    setAddErrors(validation)
    if (Object.keys(validation).length > 0) return

    setAddingItem(true)
    try {
      await adminApi.addAdminFlashDealItem(campaignId, {
        skuId: selectedSku.id,
        flashPrice,
        quotaQty,
        maxPerBuyer,
        status: 'ACTIVE',
      })
      showToast({
        type: 'success',
        title: t('flashItems.added'),
        message: `${selectedProduct?.name ?? t('flashItems.productFallback')} (${selectedSku.skuCode})`,
      })
      setSelectedProduct(null)
      setSelectedSkuId('')
      setFlashPriceInput('')
      setQuotaInput('')
      setMaxPerBuyerInput(String(FLASH_DEAL_DEFAULT_MAX_PER_BUYER))
      setAddErrors({})
      detailQuery.reload()
      onChanged()
    } catch (err) {
      showToast({ type: 'error', title: t('flashItems.addFailed'), message: toApiError(err).message })
    } finally {
      setAddingItem(false)
    }
  }

  const removeItem = async (item: AdminFlashDealItem) => {
    setBusyItemId(item.id)
    try {
      const res = await adminApi.removeAdminFlashDealItem(campaignId, item.id)
      showToast({
        type: 'success',
        title: res.mode === 'DELETED' ? t('flashItems.removed') : t('flashItems.markedCancelled'),
        message: item.productName,
      })
      detailQuery.reload()
      onChanged()
    } catch (err) {
      showToast({ type: 'error', title: t('flashItems.removeFailed'), message: toApiError(err).message })
    } finally {
      setBusyItemId(null)
    }
  }

  const toggleItemStatus = async (item: AdminFlashDealItem) => {
    const nextStatus = item.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    setBusyItemId(item.id)
    try {
      await adminApi.updateAdminFlashDealItem(campaignId, item.id, { status: nextStatus })
      showToast({
        type: 'success',
        title: nextStatus === 'PAUSED' ? t('flashItems.paused') : t('flashItems.resumed'),
        message: item.productName,
      })
      detailQuery.reload()
      onChanged()
    } catch (err) {
      showToast({ type: 'error', title: t('flashItems.statusFailed'), message: toApiError(err).message })
    } finally {
      setBusyItemId(null)
    }
  }

  if (detailQuery.error) {
    return (
      <div className="flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle>{t('flashItems.manageTitle')}</DialogTitle>
        </DialogHeader>
        <SectionError error={detailQuery.error} onRetry={detailQuery.reload} />
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="flex flex-col gap-3 py-6" aria-busy="true">
        <DialogHeader>
          <DialogTitle>{t('flashItems.loading')}</DialogTitle>
        </DialogHeader>
        <div className="skeleton h-14" />
        <div className="skeleton h-32" />
      </div>
    )
  }

  const statusMeta = flashDealStatusMeta(detail.status)
  const editable = canManageCampaignItems(detail.status)
  const cancellable = canCancelCampaign(detail.status)
  const existingSkuIds = new Set(detail.items.map((item) => item.skuId))
  const activeProductIds = new Set(detail.items.filter((item) => item.status !== 'CANCELLED').map((item) => item.productId))
  const productAlreadyInCampaign = Boolean(selectedProduct && activeProductIds.has(selectedProduct.id))

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader className="pr-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Zap className="size-5 text-action" />
            <DialogTitle>{detail.title}</DialogTitle>
            <TonePill tone={statusMeta.tone}>{statusMeta.label}</TonePill>
          </div>
          {cancellable && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="border-danger/40 text-danger hover:bg-danger/10"
              onClick={() => onRequestCancel(detail)}
            >
              <Ban className="size-3.5" />
              {t('flashItems.emergencyCancel')}
            </Button>
          )}
        </div>
        <DialogDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="tabular-nums">
            {formatOrderDate(detail.startsAt)} → {formatOrderDate(detail.endsAt)}
          </span>
          <span>·</span>
          <span>{t('flashItems.duration', { value: formatCampaignDuration(detail.startsAt, detail.endsAt) })}</span>
          <span>·</span>
          <span className="tabular-nums">
            {t('flashItems.summary', { count: detail.items.length, sold: detail.totalSold, quota: detail.totalQuota })}
          </span>
        </DialogDescription>
      </DialogHeader>

      {/* Add SKU Section */}
      {editable && (
        <section className="rounded border border-line bg-canvas/50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Plus className="size-4 text-action" />
              {t('flashItems.addTitle')}
            </h3>
            {selectedProduct && (
              <button
                type="button"
                onClick={() => {
                  setSelectedProduct(null)
                  setSelectedSkuId('')
                  setAddErrors({})
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-muted hover:text-ink"
              >
                <X className="size-3.5" />
                {t('flashItems.clearSelection')}
              </button>
            )}
          </div>

          <form onSubmit={handleSearchProducts} className="flex gap-2">
            <label htmlFor="fd-sku-search" className="sr-only">
              {t('flashItems.searchLabel')}
            </label>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted" />
              <Input
                id="fd-sku-search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('flashItems.searchPlaceholder')}
                className="h-9 pl-8"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm" className="h-9" disabled={searching}>
              {searching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              {t('flashItems.find')}
            </Button>
          </form>

          {loadingProduct && (
            <p className="m-0 flex items-center gap-1.5 text-xs text-muted">
              <Loader2 className="size-3.5 animate-spin" />
              {t('flashItems.loadingVariants')}
            </p>
          )}

          {!selectedProduct && hasSearched && !searching && (
            <div className="max-h-48 overflow-y-auto rounded border border-line bg-surface divide-y divide-line">
              {searchResults.length === 0 ? (
                <p className="m-0 p-3 text-center text-xs text-muted">{t('flashItems.noResults')}</p>
              ) : (
                searchResults.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => void pickProduct(product)}
                    className="flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-3 py-2 text-left transition-colors hover:bg-canvas/70"
                  >
                    <img
                      src={product.imageUrl || FALLBACK_PRODUCT_IMAGE}
                      alt=""
                      className="size-9 shrink-0 rounded border border-line bg-white object-cover"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-xs font-semibold text-ink">{product.name}</p>
                      <p className="m-0 text-[11px] text-muted tabular-nums">
                        {formatMoney(product.price)} · {t('flashItems.stock', { amount: product.availableQuantity })}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-action">{t('flashItems.select')}</span>
                  </button>
                ))
              )}
            </div>
          )}

          {selectedProduct && (
            <form onSubmit={handleAddSku} noValidate className="rounded border border-line bg-surface p-3.5 space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src={selectedProduct.imageUrl || FALLBACK_PRODUCT_IMAGE}
                  alt=""
                  className="size-11 shrink-0 rounded border border-line bg-white object-cover"
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                  }}
                />
                <div className="min-w-0 flex-1">
                  <p className="m-0 truncate text-sm font-semibold text-ink">{selectedProduct.name}</p>
                  {selectedSku && (
                    <p className="m-0 text-xs text-muted tabular-nums">
                      {t('flashItems.regularPrice')} <strong className="text-ink">{formatMoney(selectedRegularPrice)}</strong> · {t('flashItems.availableStock')}{' '}
                      <strong className="text-ink">{selectedSku.availableQuantity}</strong>
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-4">
                  <label htmlFor="fd-sku-select" className="text-xs font-semibold text-ink">
                    {t('flashItems.variant')}
                  </label>
                  <NativeSelect
                    id="fd-sku-select"
                    value={selectedSkuId}
                    disabled={addingItem}
                    onChange={(e) => handleSelectSku(e.target.value)}
                  >
                    {selectedProduct.skus.map((sku) => {
                      const alreadyIn = existingSkuIds.has(sku.id)
                      return (
                        <option key={sku.id} value={sku.id} disabled={alreadyIn || sku.availableQuantity <= 0}>
                          {t(alreadyIn ? 'flashItems.skuOptionAdded' : 'flashItems.skuOption', { label: skuLabel(sku), price: formatMoney(regularPriceOfSku(sku)), stock: sku.availableQuantity })}
                        </option>
                      )
                    })}
                  </NativeSelect>
                </div>

                <div className="flex flex-col gap-1 sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="fd-add-price" className="text-xs font-semibold text-ink">
                      {t('flashItems.flashPrice')} <span className="text-danger">*</span>
                    </label>
                    {addDiscountPct > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-danger/10 px-1.5 py-0.5 text-[11px] font-bold text-danger tabular-nums">
                        <Percent className="size-3" />{t('flashItems.off', { pct: addDiscountPct })}
                      </span>
                    )}
                  </div>
                  <Input
                    id="fd-add-price"
                    type="number"
                    min={1}
                    step={1000}
                    value={flashPriceInput}
                    disabled={addingItem || !selectedSku}
                    onChange={(e) => {
                      setFlashPriceInput(e.target.value)
                      if (addErrors.flashPrice) setAddErrors((prev) => ({ ...prev, flashPrice: undefined }))
                    }}
                    className={cn('h-9 tabular-nums', addErrors.flashPrice && 'border-danger')}
                  />
                  {addErrors.flashPrice && (
                    <p role="alert" className="m-0 text-[11px] text-danger">
                      {addErrors.flashPrice}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="fd-add-quota" className="text-xs font-semibold text-ink">
                    {t('flashItems.quota', { max: selectedSku?.availableQuantity ?? 0 })} <span className="text-danger">*</span>
                  </label>
                  <Input
                    id="fd-add-quota"
                    type="number"
                    min={1}
                    max={selectedSku?.availableQuantity ?? 1}
                    step={1}
                    value={quotaInput}
                    disabled={addingItem || !selectedSku}
                    onChange={(e) => {
                      setQuotaInput(e.target.value)
                      if (addErrors.quotaQty) setAddErrors((prev) => ({ ...prev, quotaQty: undefined }))
                    }}
                    className={cn('h-9 tabular-nums', addErrors.quotaQty && 'border-danger')}
                  />
                  {addErrors.quotaQty && (
                    <p role="alert" className="m-0 text-[11px] text-danger">
                      {addErrors.quotaQty}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="fd-add-max-buyer" className="text-xs font-semibold text-ink">
                    {t('flashItems.maxPerBuyer')} <span className="text-danger">*</span>
                  </label>
                  <Input
                    id="fd-add-max-buyer"
                    type="number"
                    min={1}
                    step={1}
                    value={maxPerBuyerInput}
                    disabled={addingItem || !selectedSku}
                    onChange={(e) => {
                      setMaxPerBuyerInput(e.target.value)
                      if (addErrors.maxPerBuyer) setAddErrors((prev) => ({ ...prev, maxPerBuyer: undefined }))
                    }}
                    className={cn('h-9 tabular-nums', addErrors.maxPerBuyer && 'border-danger')}
                  />
                  {addErrors.maxPerBuyer && (
                    <p role="alert" className="m-0 text-[11px] text-danger">
                      {addErrors.maxPerBuyer}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                {productAlreadyInCampaign ? (
                  <p className="m-0 text-[11px] font-medium text-amber-on-white">
                    {t('flashItems.productAlreadyIn')}
                  </p>
                ) : (
                  <span className="text-[11px] text-muted">{t('flashItems.minDiscountHint')}</span>
                )}
                <Button
                  type="submit"
                  size="sm"
                  disabled={addingItem || !selectedSku || existingSkuIds.has(selectedSku.id) || productAlreadyInCampaign}
                >
                  {addingItem ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  {addingItem ? t('flashItems.adding') : t('flashItems.addToCampaign')}
                </Button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Campaign Items List */}
      <section className="space-y-2.5">
        <h3 className="m-0 flex items-center gap-1.5 text-sm font-semibold text-ink">
          <Package className="size-4 text-action" />
          {t('flashItems.listTitle', { count: detail.items.length })}
        </h3>

        {detail.items.length === 0 ? (
          <div className="rounded border border-dashed border-line bg-canvas/40 p-6 text-center text-xs text-muted">
            {t('flashItems.empty')}
          </div>
        ) : (
          <div className="overflow-x-auto rounded border border-line bg-surface">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="bg-canvas text-[11px] tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">{t('flashItems.colProduct')}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">{t('flashItems.colPricing')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('flashItems.colSold')}</th>
                  <th className="px-3 py-2.5 text-center font-semibold">{t('flashItems.colStatus')}</th>
                  {editable && <th className="px-3 py-2.5 text-right font-semibold">{t('flashItems.colActions')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {detail.items.map((item) => {
                  const isBusy = busyItemId === item.id
                  const soldPct = dealSoldPercent(item.soldQty, item.quotaQty)
                  const discPct = flashDealDiscountPercent(item.flashPrice, item.regularPrice)
                  // Bán hết suất thì Pause / Resume không còn tác dụng
                  const soldOut = item.quotaQty > 0 && item.soldQty >= item.quotaQty

                  return (
                    <tr key={item.id} className="align-top">
                      <td className="px-3 py-3">
                        <div className="flex items-start gap-2.5">
                          <img
                            src={item.imageUrl || FALLBACK_PRODUCT_IMAGE}
                            alt=""
                            className="size-11 shrink-0 rounded border border-line bg-white object-cover"
                            onError={(e) => {
                              if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                            }}
                          />
                          <div className="min-w-0">
                            <p className="m-0 line-clamp-1 font-semibold text-ink">{item.productName}</p>
                            <p className="m-0 mt-0.5 font-mono text-[11px] text-muted">
                              {item.skuCode}
                              {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                            </p>
                            <p className="m-0 mt-0.5 text-[11px] text-muted tabular-nums">
                              {t('flashItems.stockMax', { stock: item.availableQty, max: item.maxPerBuyer })}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div>
                          <div className="font-bold text-price tabular-nums">{formatMoney(item.flashPrice)}</div>
                          <div className="text-[11px] text-muted line-through tabular-nums">{formatMoney(item.regularPrice)}</div>
                          {discPct > 0 && (
                            <span className="mt-0.5 inline-block rounded bg-danger/10 px-1.5 py-0.5 text-[10px] font-bold text-danger tabular-nums">
                              −{discPct}%
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <div className="min-w-[130px] space-y-1">
                          <div className="flex items-center justify-between text-[11px] tabular-nums">
                            <span className="font-semibold text-ink">
                              {t('flashItems.soldQuota', { sold: item.soldQty, quota: item.quotaQty })}
                            </span>
                            <span className="text-muted">{soldOut ? t('flashItems.soldOut') : `${soldPct}%`}</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                            <div
                              className={cn('h-full rounded-full transition-all', soldPct >= 90 ? 'bg-danger' : 'bg-action')}
                              style={{ width: `${soldPct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <TonePill tone={item.status === 'ACTIVE' ? 'ok' : item.status === 'PAUSED' ? 'warn' : 'bad'}>
                          {t(`flashItemStatus.${item.status === 'ACTIVE' || item.status === 'PAUSED' ? item.status : 'CANCELLED'}`)}
                        </TonePill>
                      </td>

                      {editable && (
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          {item.status === 'CANCELLED' ? (
                            <span className="text-[11px] text-muted">{t('flashItems.locked')}</span>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className={cn(
                                  'h-7 px-2 text-xs',
                                  item.status === 'ACTIVE'
                                    ? 'text-amber-on-white hover:border-amber/60'
                                    : 'text-success hover:border-success/60',
                                )}
                                disabled={isBusy || soldOut}
                                title={soldOut ? t('flashItems.soldOutTitle') : undefined}
                                onClick={() => void toggleItemStatus(item)}
                              >
                                {isBusy ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : item.status === 'ACTIVE' ? (
                                  <Pause className="size-3.5" />
                                ) : (
                                  <Play className="size-3.5" />
                                )}
                                {item.status === 'ACTIVE' ? t('flashItems.pause') : t('flashItems.resume')}
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                aria-label={t('flashItems.removeAria', { name: item.productName })}
                                className="h-7 px-2 text-xs text-danger hover:border-danger/60 hover:bg-danger/5"
                                disabled={isBusy}
                                onClick={() => void removeItem(item)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
