import { useState, type FormEvent } from 'react'
import {
  Ban,
  Check,
  Loader2,
  Package,
  Pause,
  Pencil,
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
  canEditFlashPrice,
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

  // Inline item edit + pause state
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [editPrice, setEditPrice] = useState('')
  const [editQuota, setEditQuota] = useState('')
  const [editMaxPerBuyer, setEditMaxPerBuyer] = useState('')
  const [editErrors, setEditErrors] = useState<FlashDealItemErrors>({})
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
      showToast({ type: 'error', title: 'Could not search products', message: toApiError(err).message })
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
      showToast({ type: 'error', title: 'Could not load product SKUs', message: toApiError(err).message })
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
        title: 'SKU added to campaign',
        message: `${selectedProduct?.name ?? 'Product'} (${selectedSku.skuCode})`,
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
      showToast({ type: 'error', title: 'Could not add SKU', message: toApiError(err).message })
    } finally {
      setAddingItem(false)
    }
  }

  const startEditingItem = (item: AdminFlashDealItem) => {
    setEditingItemId(item.id)
    setEditPrice(String(item.flashPrice))
    setEditQuota(String(item.quotaQty))
    setEditMaxPerBuyer(String(item.maxPerBuyer))
    setEditErrors({})
  }

  const saveEditItem = async (item: AdminFlashDealItem) => {
    const priceEditable = detail ? canEditFlashPrice(detail.status) : false
    const flashPrice = Number(editPrice)
    const quotaQty = Number(editQuota)
    const maxPerBuyer = Number(editMaxPerBuyer)
    const validation = validateFlashDealItem({
      flashPrice,
      regularPrice: item.regularPrice,
      quotaQty,
      availableQty: item.availableQty,
      maxPerBuyer,
      soldQty: item.soldQty,
      checkPrice: priceEditable,
    })
    setEditErrors(validation)
    if (Object.keys(validation).length > 0) return

    setBusyItemId(item.id)
    try {
      await adminApi.updateAdminFlashDealItem(campaignId, item.id, {
        ...(priceEditable ? { flashPrice } : {}),
        quotaQty,
        maxPerBuyer,
      })
      showToast({ type: 'success', title: 'SKU updated', message: item.productName })
      setEditingItemId(null)
      detailQuery.reload()
      onChanged()
    } catch (err) {
      showToast({ type: 'error', title: 'Could not update SKU', message: toApiError(err).message })
    } finally {
      setBusyItemId(null)
    }
  }

  const removeItem = async (item: AdminFlashDealItem) => {
    setBusyItemId(item.id)
    try {
      const res = await adminApi.removeAdminFlashDealItem(campaignId, item.id)
      showToast({
        type: 'success',
        title: res.mode === 'DELETED' ? 'SKU removed from campaign' : 'SKU marked as cancelled',
        message: item.productName,
      })
      if (editingItemId === item.id) setEditingItemId(null)
      detailQuery.reload()
      onChanged()
    } catch (err) {
      showToast({ type: 'error', title: 'Could not remove SKU', message: toApiError(err).message })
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
        title: nextStatus === 'PAUSED' ? 'SKU paused' : 'SKU resumed',
        message: item.productName,
      })
      detailQuery.reload()
      onChanged()
    } catch (err) {
      showToast({ type: 'error', title: 'Could not update SKU status', message: toApiError(err).message })
    } finally {
      setBusyItemId(null)
    }
  }

  if (detailQuery.error) {
    return (
      <div className="flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle>Manage campaign SKUs</DialogTitle>
        </DialogHeader>
        <SectionError error={detailQuery.error} onRetry={detailQuery.reload} />
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="flex flex-col gap-3 py-6" aria-busy="true">
        <DialogHeader>
          <DialogTitle>Loading campaign…</DialogTitle>
        </DialogHeader>
        <div className="skeleton h-14" />
        <div className="skeleton h-32" />
      </div>
    )
  }

  const statusMeta = flashDealStatusMeta(detail.status)
  const editable = canManageCampaignItems(detail.status)
  const priceEditable = canEditFlashPrice(detail.status)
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
              Emergency cancel
            </Button>
          )}
        </div>
        <DialogDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="tabular-nums">
            {formatOrderDate(detail.startsAt)} → {formatOrderDate(detail.endsAt)}
          </span>
          <span>·</span>
          <span>Duration: {formatCampaignDuration(detail.startsAt, detail.endsAt)}</span>
          <span>·</span>
          <span className="tabular-nums">
            {detail.items.length} SKU{detail.items.length === 1 ? '' : 's'} · {detail.totalSold}/{detail.totalQuota} sold
          </span>
        </DialogDescription>
      </DialogHeader>

      {/* Add SKU Section */}
      {editable && (
        <section className="rounded border border-line bg-canvas/50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Plus className="size-4 text-action" />
              Add product SKU to campaign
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
                Clear selection
              </button>
            )}
          </div>

          <form onSubmit={handleSearchProducts} className="flex gap-2">
            <label htmlFor="fd-sku-search" className="sr-only">
              Search catalog products
            </label>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted" />
              <Input
                id="fd-sku-search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search products by name to pick a SKU…"
                className="h-9 pl-8"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm" className="h-9" disabled={searching}>
              {searching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              Find products
            </Button>
          </form>

          {loadingProduct && (
            <p className="m-0 flex items-center gap-1.5 text-xs text-muted">
              <Loader2 className="size-3.5 animate-spin" />
              Loading product variants…
            </p>
          )}

          {!selectedProduct && hasSearched && !searching && (
            <div className="max-h-48 overflow-y-auto rounded border border-line bg-surface divide-y divide-line">
              {searchResults.length === 0 ? (
                <p className="m-0 p-3 text-center text-xs text-muted">No matching products found.</p>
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
                        {formatMoney(product.price)} · Stock: {product.availableQuantity}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-action">Select</span>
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
                      Regular price: <strong className="text-ink">{formatMoney(selectedRegularPrice)}</strong> · Available stock:{' '}
                      <strong className="text-ink">{selectedSku.availableQuantity}</strong>
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-4">
                  <label htmlFor="fd-sku-select" className="text-xs font-semibold text-ink">
                    Variant / SKU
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
                          {skuLabel(sku)} — {formatMoney(regularPriceOfSku(sku))} (Stock: {sku.availableQuantity}
                          {alreadyIn ? ', already added' : ''})
                        </option>
                      )
                    })}
                  </NativeSelect>
                </div>

                <div className="flex flex-col gap-1 sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="fd-add-price" className="text-xs font-semibold text-ink">
                      Flash price (₫) <span className="text-danger">*</span>
                    </label>
                    {addDiscountPct > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-danger/10 px-1.5 py-0.5 text-[11px] font-bold text-danger tabular-nums">
                        <Percent className="size-3" />−{addDiscountPct}% off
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
                    Quota (≤ {selectedSku?.availableQuantity ?? 0}) <span className="text-danger">*</span>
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
                    Max per buyer <span className="text-danger">*</span>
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
                    Another SKU of this product is already active in this campaign.
                  </p>
                ) : (
                  <span className="text-[11px] text-muted">Minimum discount: 5% or 1,000₫ off regular price.</span>
                )}
                <Button
                  type="submit"
                  size="sm"
                  disabled={addingItem || !selectedSku || existingSkuIds.has(selectedSku.id) || productAlreadyInCampaign}
                >
                  {addingItem ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  {addingItem ? 'Adding SKU…' : 'Add to campaign'}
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
          Campaign SKUs ({detail.items.length})
        </h3>

        {detail.items.length === 0 ? (
          <div className="rounded border border-dashed border-line bg-canvas/40 p-6 text-center text-xs text-muted">
            No SKUs have been added to this campaign yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded border border-line bg-surface">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="bg-canvas text-[11px] tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Product / SKU</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Pricing</th>
                  <th className="px-3 py-2.5 font-semibold">Sold / Quota</th>
                  <th className="px-3 py-2.5 text-center font-semibold">Status</th>
                  {editable && <th className="px-3 py-2.5 text-right font-semibold">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {detail.items.map((item) => {
                  const isEditing = editingItemId === item.id
                  const isBusy = busyItemId === item.id
                  const soldPct = dealSoldPercent(item.soldQty, item.quotaQty)
                  const discPct = flashDealDiscountPercent(item.flashPrice, item.regularPrice)
                  const editDiscPct = flashDealDiscountPercent(Number(editPrice), item.regularPrice)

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
                              Stock: {item.availableQty} · Max {item.maxPerBuyer} / buyer
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex flex-col items-end gap-1">
                            <Input
                              type="number"
                              min={1}
                              step={1000}
                              aria-label="Edit flash price"
                              value={editPrice}
                              disabled={isBusy || !priceEditable}
                              onChange={(e) => setEditPrice(e.target.value)}
                              className={cn('h-8 w-28 text-right text-xs tabular-nums', editErrors.flashPrice && 'border-danger')}
                            />
                            <span className="text-[11px] text-muted tabular-nums">
                              {priceEditable ? (
                                <>
                                  Reg: {formatMoney(item.regularPrice)}
                                  {editDiscPct > 0 ? ` (−${editDiscPct}%)` : ''}
                                </>
                              ) : (
                                'Price locked while live'
                              )}
                            </span>
                            {editErrors.flashPrice && (
                              <span className="max-w-[180px] whitespace-normal text-[10px] text-danger">{editErrors.flashPrice}</span>
                            )}
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-price tabular-nums">{formatMoney(item.flashPrice)}</div>
                            <div className="text-[11px] text-muted line-through tabular-nums">{formatMoney(item.regularPrice)}</div>
                            {discPct > 0 && (
                              <span className="mt-0.5 inline-block rounded bg-danger/10 px-1.5 py-0.5 text-[10px] font-bold text-danger tabular-nums">
                                −{discPct}%
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3">
                        {isEditing ? (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="w-14 text-[11px] text-muted">Quota:</span>
                              <Input
                                type="number"
                                min={Math.max(1, item.soldQty)}
                                max={item.availableQty + item.soldQty}
                                step={1}
                                aria-label="Edit quota"
                                value={editQuota}
                                disabled={isBusy}
                                onChange={(e) => setEditQuota(e.target.value)}
                                className={cn('h-7 w-20 text-xs tabular-nums', editErrors.quotaQty && 'border-danger')}
                              />
                            </div>
                            {editErrors.quotaQty && <span className="text-[10px] text-danger">{editErrors.quotaQty}</span>}
                            <div className="flex items-center gap-1.5">
                              <span className="w-14 text-[11px] text-muted">Max/user:</span>
                              <Input
                                type="number"
                                min={1}
                                step={1}
                                aria-label="Edit max per buyer"
                                value={editMaxPerBuyer}
                                disabled={isBusy}
                                onChange={(e) => setEditMaxPerBuyer(e.target.value)}
                                className={cn('h-7 w-20 text-xs tabular-nums', editErrors.maxPerBuyer && 'border-danger')}
                              />
                            </div>
                            {editErrors.maxPerBuyer && <span className="text-[10px] text-danger">{editErrors.maxPerBuyer}</span>}
                          </div>
                        ) : (
                          <div className="min-w-[130px] space-y-1">
                            <div className="flex items-center justify-between text-[11px] tabular-nums">
                              <span className="font-semibold text-ink">
                                {item.soldQty} / {item.quotaQty} sold
                              </span>
                              <span className="text-muted">{soldPct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-all',
                                  soldPct >= 90 ? 'bg-danger' : 'bg-action',
                                )}
                                style={{ width: `${soldPct}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <TonePill tone={item.status === 'ACTIVE' ? 'ok' : item.status === 'PAUSED' ? 'warn' : 'bad'}>
                          {item.status === 'ACTIVE' ? 'Active' : item.status === 'PAUSED' ? 'Paused' : 'Cancelled'}
                        </TonePill>
                      </td>

                      {editable && (
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          {item.status === 'CANCELLED' ? (
                            <span className="text-[11px] text-muted">Locked</span>
                          ) : isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                disabled={isBusy}
                                onClick={() => void saveEditItem(item)}
                              >
                                {isBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                                Save
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                disabled={isBusy}
                                onClick={() => setEditingItemId(null)}
                              >
                                <X className="size-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                disabled={isBusy}
                                onClick={() => startEditingItem(item)}
                              >
                                <Pencil className="size-3.5" />
                                Edit
                              </Button>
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
                                disabled={isBusy}
                                onClick={() => void toggleItemStatus(item)}
                              >
                                {isBusy ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : item.status === 'ACTIVE' ? (
                                  <Pause className="size-3.5" />
                                ) : (
                                  <Play className="size-3.5" />
                                )}
                                {item.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                aria-label={`Remove ${item.productName}`}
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
