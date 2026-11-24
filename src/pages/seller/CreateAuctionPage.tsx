import { useEffect, useMemo, useRef, useState } from 'react'
import { Form, Formik, useFormikContext, type FormikHelpers } from 'formik'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import * as Yup from 'yup'
import { isSampleData, sellerApi, sellerProductsApi, toApiError } from '@/api'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import FormField from '@/components/common/FormField'
import Icon from '@/components/common/Icon'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import SellerReputationGate from '@/components/seller/SellerReputationGate'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import { isPastDateTimeLocal, minDateTimeLocal, minEndDateTimeLocal, toDateTimeLocal } from '@/utils/dateTimeInput'
import { currentIntlLocale, formatMoney } from '@/utils/format'
import type { CreatedAuction, SellerProduct, SellerSku } from '@/types'

// /seller/auctions/new (FE-307, BE NEX-303.1, A1): Seller chọn sản phẩm + SKU và lên lịch phiên đấu giá theo đúng hợp đồng BE.
const MIN_START_PRICE = 50_000
const BID_STEPS = [10_000, 50_000, 100_000, 500_000]
const MIN_DURATION_MIN = 60
const MAX_DURATION_H = 168
const MAX_ACTIVE_AUCTIONS = 5
const MIN_LEAD_MIN = 5

interface Values {
  productId: string
  skuId: string
  startPrice: number | ''
  reservePrice: number | ''
  bidIncrement: number
  /** Giá trị ô datetime-local: "2026-10-24T09:00" */
  startsAt: string
  endsAt: string
}

const minutesBetween = (start: string, end: string) =>
  (new Date(end).getTime() - new Date(start).getTime()) / 60_000

function defaultSchedule() {
  const start = new Date(Date.now() + 60 * 60_000)
  start.setMinutes(start.getMinutes() < 30 ? 30 : 60, 0, 0)
  const end = new Date(start.getTime() + 24 * 60 * 60_000)
  return { startsAt: toDateTimeLocal(start), endsAt: toDateTimeLocal(end) }
}

function durationLabel(minutes: number, t: TFunction<'seller'>) {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—'
  const days = Math.floor(minutes / (60 * 24))
  const hours = Math.floor((minutes % (60 * 24)) / 60)
  const mins = Math.round(minutes % 60)
  return [
    days && t('auctions.create.durationDays', { count: days }),
    hours && t('auctions.create.durationHours', { count: hours }),
    mins && t('auctions.create.durationMinutes', { count: mins }),
  ]
    .filter(Boolean)
    .join(' ')
}

const formatSchedule = (local: string) =>
  local
    ? new Date(local).toLocaleString(currentIntlLocale(), {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'

const formatSkuAttributes = (attrs?: Record<string, string> | null) => {
  if (!attrs || Object.keys(attrs).length === 0) return ''
  return Object.entries(attrs)
    .filter(([k]) => k.toLowerCase() !== 'variant' || attrs[k] !== 'default')
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ')
}

const schemaFor = (openedAt: number, t: TFunction<'seller'>) => {
  const pastTimeMessage = t('auctions.create.validation.pastTime')
  return Yup.object({
    productId: Yup.string().required(t('auctions.create.validation.productRequired')),
    skuId: Yup.string().required(t('auctions.create.validation.skuRequired')),
    startPrice: Yup.number()
      .typeError(t('auctions.create.validation.startPriceRequired'))
      .required(t('auctions.create.validation.startPriceRequired'))
      .integer(t('auctions.create.validation.priceInteger'))
      .min(MIN_START_PRICE, t('auctions.create.validation.startPriceMin', { min: formatMoney(MIN_START_PRICE) })),
    reservePrice: Yup.number()
      .typeError(t('auctions.create.validation.reservePriceRequired'))
      .required(t('auctions.create.validation.reservePriceRequired'))
      .integer(t('auctions.create.validation.priceInteger'))
      .min(Yup.ref('startPrice'), t('auctions.create.validation.reservePriceMin')),
    bidIncrement: Yup.number().oneOf(BID_STEPS).required(),
    startsAt: Yup.string()
      .required(t('auctions.create.validation.startsAtRequired'))
      .test('not-past', pastTimeMessage, (v) => !v || !isPastDateTimeLocal(v, openedAt))
      .test(
        'lead',
        t('auctions.create.validation.startLeadMin', { min: MIN_LEAD_MIN }),
        (v) => !v || new Date(v).getTime() >= openedAt + MIN_LEAD_MIN * 60_000,
      ),
    endsAt: Yup.string()
      .required(t('auctions.create.validation.endsAtRequired'))
      .test('not-past', pastTimeMessage, (v) => !v || !isPastDateTimeLocal(v, openedAt))
      .test('min', t('auctions.create.validation.durationMin', { min: MIN_DURATION_MIN }), function (v) {
        return !v || !this.parent.startsAt || minutesBetween(this.parent.startsAt, v) >= MIN_DURATION_MIN
      })
      .test('max', t('auctions.create.validation.durationMax', { days: MAX_DURATION_H / 24 }), function (v) {
        return !v || !this.parent.startsAt || minutesBetween(this.parent.startsAt, v) <= MAX_DURATION_H * 60
      }),
  })
}

export default function CreateAuctionPage() {
  const { t } = useTranslation('seller')
  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <Breadcrumb
        items={[
          { label: t('hubLabel'), to: ROUTES.seller },
          { label: t('auctions.create.breadcrumbAuctions'), to: ROUTES.sellerAuctions },
          { label: t('auctions.create.breadcrumbNew') },
        ]}
      />
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 flex-col gap-4">
          <header className="rounded border border-line bg-surface p-4 sm:p-6">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">{t('auctions.create.title')}</h1>
            <p className="m-0 mt-1 text-sm text-muted">{t('auctions.create.subtitle')}</p>
          </header>

          {isSampleData('seller') && <SampleDataNote subject="seller" />}

          <SellerReputationGate>
            <CreateAuctionContent />
          </SellerReputationGate>
        </div>
      </div>
    </div>
  )
}

function CreateAuctionContent() {
  const { t } = useTranslation('seller')
  const { user } = useAuth()
  const { showToast } = useToast()

  // Chỉ tải danh sách sản phẩm + SKU khi SellerReputationGate đã cho qua (tránh gọi API thừa khi bị chặn)
  const products = useAsync(
    () => (user ? sellerProductsApi.listProducts({ limit: 100 }) : Promise.resolve(null)),
    [user?.id]
  )
  const [created, setCreated] = useState<{ auction: CreatedAuction; product: SellerProduct; sku?: SellerSku } | null>(null)
  // Mốc "bây giờ" cố định lúc mở form cho min lịch; lúc submit kiểm tra lại với Date.now() (M2)
  const [openedAt] = useState(() => Date.now())
  const validationSchema = useMemo(() => schemaFor(openedAt, t), [openedAt, t])
  const initialValues = useMemo<Values>(
    () => ({ productId: '', skuId: '', startPrice: '', reservePrice: '', bidIncrement: BID_STEPS[1], ...defaultSchedule() }),
    []
  )

  const items = products.data?.items ?? []

  const submit = async (values: Values, { setErrors, setFieldError }: FormikHelpers<Values>) => {
    const now = Date.now()
    if (isPastDateTimeLocal(values.startsAt, now)) {
      setFieldError('startsAt', t('auctions.create.validation.pastTime'))
      return
    }
    if (new Date(values.startsAt).getTime() < now + MIN_LEAD_MIN * 60_000) {
      setFieldError('startsAt', t('auctions.create.validation.startLeadMin', { min: MIN_LEAD_MIN }))
      return
    }
    if (isPastDateTimeLocal(values.endsAt, now)) {
      setFieldError('endsAt', t('auctions.create.validation.pastTime'))
      return
    }
    try {
      const auction = await sellerApi.createAuction({
        skuId: values.skuId,
        startPrice: Number(values.startPrice),
        reservePrice: Number(values.reservePrice),
        bidIncrement: values.bidIncrement,
        startsAt: new Date(values.startsAt).toISOString(),
        endsAt: new Date(values.endsAt).toISOString(),
      })
      const product = items.find((p) => p.id === values.productId)!
      const sku = product.skus?.find((s) => s.id === values.skuId)
      setCreated({ auction, product, sku })
      showToast({ type: 'success', title: t('auctions.create.toastSuccess') })
    } catch (e) {
      const error = toApiError(e)
      if (error.errorCode === 'INVALID_RESERVE_PRICE') {
        setErrors({ reservePrice: error.message })
      } else if (error.errorCode === 'INVALID_AUCTION_SCHEDULE') {
        setErrors({ endsAt: error.message })
      } else if (error.errorCode === 'AUCTION_SKU_INELIGIBLE') {
        setErrors({ skuId: error.message })
      } else if (error.errorCode === 'AUCTION_ALREADY_OPEN') {
        setErrors({ skuId: t('auctions.create.alreadyOpenError') })
      } else if (error.errorCode === 'AUCTION_SKU_NOT_OWNED_OR_INELIGIBLE') {
        setErrors({ productId: error.message })
      } else if (Object.keys(error.fieldErrors).length) {
        setErrors(error.fieldErrors)
      } else {
        showToast({ type: 'error', title: t('auctions.create.toastError'), message: error.message })
      }
    }
  }

  if (created) {
    return (
      <CreatedPanel
        auction={created.auction}
        product={created.product}
        sku={created.sku}
        onAnother={() => setCreated(null)}
      />
    )
  }
  if (products.error) return <SectionError error={products.error} onRetry={products.reload} />
  if (!products.data) return <div className="skeleton h-96" aria-hidden="true" />
  if (items.length === 0) {
    return (
      <EmptyState
        icon="inventory_2"
        title={t('auctions.create.noProductsTitle')}
        description={t('auctions.create.noProductsDesc')}
        action={
          <Button asChild>
            <Link to={ROUTES.sellerProducts}>{t('auctions.create.goToProducts')}</Link>
          </Button>
        }
      />
    )
  }
  return (
    <Formik initialValues={initialValues} validationSchema={validationSchema} onSubmit={submit}>
      <AuctionForm products={items} openedAt={openedAt} />
    </Formik>
  )
}

function AuctionForm({ products, openedAt }: { products: SellerProduct[]; openedAt: number }) {
  const { t } = useTranslation('seller')
  const { values, isSubmitting, setFieldTouched } = useFormikContext<Values>()
  const selected = products.find((p) => p.id === values.productId)
  const selectedSku = selected?.skus?.find((s) => s.id === values.skuId)

  // Khi đổi giờ bắt đầu (vd dời sang sau giờ kết thúc đã chọn): báo kiểm tra lại endsAt ngay
  const prevStartsAt = useRef(values.startsAt)
  useEffect(() => {
    if (prevStartsAt.current === values.startsAt) return
    prevStartsAt.current = values.startsAt
    if (values.endsAt) void setFieldTouched('endsAt', true, true)
  }, [values.startsAt, values.endsAt, setFieldTouched])

  return (
    <Form noValidate className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-4">
        {/* Section 1: Product & SKU */}
        <section aria-labelledby="product-title" className="rounded border border-line bg-surface p-4 sm:p-6 space-y-4">
          <div>
            <h2 id="product-title" className="m-0 text-base font-semibold">
              {t('auctions.create.sec1Title')}
            </h2>
            <p className="m-0 mt-0.5 text-[13px] text-muted">{t('auctions.create.sec1Desc')}</p>
          </div>

          <ProductPicker products={products} />

          {selected && (
            <SkuPicker product={selected} />
          )}
        </section>

        {/* Section 2: Price */}
        <section aria-labelledby="price-title" className="rounded border border-line bg-surface p-4 sm:p-6">
          <h2 id="price-title" className="m-0 mb-3 text-base font-semibold">
            {t('auctions.create.sec2Title')}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              name="startPrice"
              label={t('auctions.create.startPriceLabel')}
              type="number"
              inputMode="numeric"
              required
              hint={t('auctions.create.startPriceHint', { min: formatMoney(MIN_START_PRICE) })}
            />
            <FormField
              name="reservePrice"
              label={t('auctions.create.reservePriceLabel')}
              type="number"
              inputMode="numeric"
              required
              hint={t('auctions.create.reservePriceHint')}
            />
          </div>
          <div className="mt-4 max-w-sm">
            <BidStepField />
          </div>
        </section>

        {/* Section 3: Schedule */}
        <section aria-labelledby="schedule-title" className="rounded border border-line bg-surface p-4 sm:p-6">
          <h2 id="schedule-title" className="m-0 mb-3 text-base font-semibold">
            {t('auctions.create.sec3Title')}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              name="startsAt"
              label={t('auctions.create.startsAtLabel')}
              type="datetime-local"
              min={minDateTimeLocal(openedAt, MIN_LEAD_MIN)}
              required
              hint={t('auctions.create.startsAtHint')}
            />
            <FormField
              name="endsAt"
              label={t('auctions.create.endsAtLabel')}
              type="datetime-local"
              min={minEndDateTimeLocal(values.startsAt, MIN_DURATION_MIN, openedAt)}
              required
              hint={t('auctions.create.endsAtHint', { days: MAX_DURATION_H / 24 })}
            />
          </div>
        </section>

        <RulesNote />

        <div className="flex flex-wrap justify-end gap-2">
          <Button asChild variant="secondary">
            <Link to={ROUTES.sellerAuctions}>{t('auctions.create.cancel')}</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            <Icon name="gavel" className="text-[18px]" />
            {isSubmitting ? t('auctions.create.scheduling') : t('auctions.create.scheduleBtn')}
          </Button>
        </div>
      </div>

      <AuctionPreview product={selected} sku={selectedSku} values={values} />
    </Form>
  )
}

function ProductPicker({ products }: { products: SellerProduct[] }) {
  const { t } = useTranslation('seller')
  const { values, setFieldValue, errors, touched, submitCount } = useFormikContext<Values>()
  const [query, setQuery] = useState('')

  const eligibleProducts = products.filter((p) => p.isAuctionEligible !== false && p.status === 'ACTIVE')
  const shown = eligibleProducts.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
  const showError = Boolean(errors.productId && (touched.productId || submitCount > 0))

  const choose = (product: SellerProduct) => {
    void setFieldValue('productId', product.id)
    const activeSkus = (product.skus ?? []).filter((s) => s.isActive !== false)

    // Nếu chỉ có 1 SKU thì tự động chọn luôn
    if (activeSkus.length === 1) {
      const sku = activeSkus[0]
      void setFieldValue('skuId', sku.id)
      if (values.startPrice === '') {
        const suggested = Math.max(MIN_START_PRICE, Math.floor(sku.price / 1000) * 1000)
        void setFieldValue('startPrice', suggested)
        if (values.reservePrice === '') void setFieldValue('reservePrice', suggested)
      }
    } else {
      // Có nhiều SKU: xoá SKU đã chọn cũ để người bán chọn SKU phù hợp
      void setFieldValue('skuId', '')
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <label className="text-[13px] font-semibold text-ink">
        {t('auctions.create.chooseProductLabel')} <span className="text-danger">*</span>
      </label>
      {products.length > 6 && (
        <Input
          type="search"
          placeholder={t('auctions.create.searchPlaceholder')}
          aria-label={t('auctions.create.searchAria')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <ul
        role="radiogroup"
        aria-label={t('auctions.create.radiogroupAria')}
        aria-invalid={showError}
        className="m-0 grid max-h-[380px] list-none gap-2 overflow-y-auto p-0 sm:grid-cols-2"
      >
        {shown.map((product) => {
          const active = values.productId === product.id
          const primaryImg = product.images?.[0]?.url || FALLBACK_PRODUCT_IMAGE
          const skusCount = product.skus?.length ?? 0

          return (
            <li key={product.id}>
              <button
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choose(product)}
                className={cn(
                  'flex w-full items-center gap-3 rounded border p-2.5 text-left transition-colors',
                  active ? 'border-action bg-brand-tint' : 'border-line bg-surface hover:border-action',
                )}
              >
                <img
                  src={primaryImg}
                  alt=""
                  loading="lazy"
                  className="size-14 shrink-0 rounded border border-line bg-white object-cover"
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                  }}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="line-clamp-2 text-[13px] font-medium text-ink">{product.name}</span>
                  <span className="text-xs text-muted">
                    {t('auctions.create.variantsAvailable', { count: skusCount })}
                  </span>
                </span>
                {active && <Icon name="check_circle" className="shrink-0 text-[20px] text-action" />}
              </button>
            </li>
          )
        })}
        {shown.length === 0 && (
          <li className="text-sm text-muted p-3">
            {eligibleProducts.length === 0
              ? t('auctions.create.noEligibleProducts')
              : t('auctions.create.noSearchMatch', { query })}
          </li>
        )}
      </ul>
      {showError && <p className="m-0 text-xs font-medium text-danger">{errors.productId}</p>}
    </div>
  )
}

function SkuPicker({ product }: { product: SellerProduct }) {
  const { t } = useTranslation('seller')
  const { values, setFieldValue, errors, touched, submitCount } = useFormikContext<Values>()
  const skus = (product.skus ?? []).filter((s) => s.isActive !== false)
  const showError = Boolean(errors.skuId && (touched.skuId || submitCount > 0))

  const handleSelectSku = (sku: SellerSku) => {
    void setFieldValue('skuId', sku.id)
    if (values.startPrice === '') {
      const suggested = Math.max(MIN_START_PRICE, Math.floor(sku.price / 1000) * 1000)
      void setFieldValue('startPrice', suggested)
      if (values.reservePrice === '') void setFieldValue('reservePrice', suggested)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-line/80 bg-canvas/30 p-3 sm:p-4">
      <div className="flex items-center justify-between">
        <label className="text-[13px] font-semibold text-ink">
          {t('auctions.create.selectSkuLabel')} <span className="text-danger">*</span>
        </label>
        <span className="text-xs text-muted">{t('auctions.create.skuOptions', { count: skus.length })}</span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {skus.map((sku) => {
          const isSelected = values.skuId === sku.id
          const attrStr = formatSkuAttributes(sku.attributes)
          return (
            <button
              key={sku.id}
              type="button"
              onClick={() => handleSelectSku(sku)}
              className={cn(
                'flex flex-col gap-1 rounded border p-2.5 text-left transition-colors text-xs',
                isSelected ? 'border-action bg-brand-tint font-medium' : 'border-line bg-surface hover:border-action/60',
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-ink truncate">{sku.skuCode}</span>
                <span className="text-action font-semibold tabular-nums">{formatMoney(sku.price)}</span>
              </div>
              {attrStr && <span className="text-muted truncate">{attrStr}</span>}
            </button>
          )
        })}
      </div>

      {showError && <p className="m-0 text-xs font-medium text-danger">{errors.skuId}</p>}
    </div>
  )
}

function BidStepField() {
  const { t } = useTranslation('seller')
  const { values, setFieldValue } = useFormikContext<Values>()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="field-bidIncrement" className="text-[13px] font-semibold text-ink">
        {t('auctions.create.bidIncrementLabel')} <span className="text-danger">*</span>
      </label>
      <NativeSelect
        id="field-bidIncrement"
        name="bidIncrement"
        value={values.bidIncrement}
        onChange={(e) => void setFieldValue('bidIncrement', Number(e.target.value))}
      >
        {BID_STEPS.map((step) => (
          <option key={step} value={step}>
            +{formatMoney(step)}
          </option>
        ))}
      </NativeSelect>
      <p className="m-0 text-xs text-muted">{t('auctions.create.bidIncrementHint')}</p>
    </div>
  )
}

function RulesNote() {
  const { t } = useTranslation('seller')
  return (
    <aside aria-label={t('auctions.create.rulesAria')} className="flex gap-3 rounded border border-amber/40 bg-amber/10 p-4 text-[13px] text-ink">
      <Icon name="shield" className="shrink-0 text-[20px] text-amber-on-white" />
      <ul className="m-0 flex list-disc flex-col gap-1 pl-4">
        <li>{t('auctions.create.rule1')}</li>
        <li>{t('auctions.create.rule2')}</li>
        <li>{t('auctions.create.rule3', { max: MAX_ACTIVE_AUCTIONS })}</li>
        <li>{t('auctions.create.rule4')}</li>
      </ul>
    </aside>
  )
}

function AuctionPreview({
  product,
  sku,
  values,
}: {
  product?: SellerProduct
  sku?: SellerSku
  values: Values
}) {
  const { t } = useTranslation('seller')
  const minutes = minutesBetween(values.startsAt, values.endsAt)
  const primaryImg = product?.images?.[0]?.url || FALLBACK_PRODUCT_IMAGE
  const attrStr = formatSkuAttributes(sku?.attributes)

  return (
    <aside aria-label={t('auctions.create.previewAria')} className="flex flex-col gap-3 rounded border border-line bg-surface p-4 xl:sticky xl:top-24">
      <p className="m-0 text-xs font-semibold tracking-[0.08em] text-muted uppercase">{t('auctions.create.previewTitle')}</p>
      {product ? (
        <div className="flex gap-3">
          <img src={primaryImg} alt="" className="size-16 shrink-0 rounded border border-line bg-white object-cover" />
          <div className="min-w-0">
            <p className="m-0 line-clamp-2 text-[13px] font-medium">{product.name}</p>
            {sku && (
              <p className="m-0 mt-0.5 text-xs text-muted truncate">
                SKU: <strong className="text-ink">{sku.skuCode}</strong>
                {attrStr ? ` (${attrStr})` : ''}
              </p>
            )}
          </div>
        </div>
      ) : (
        <p className="m-0 rounded border border-dashed border-line p-4 text-center text-[13px] text-muted">
          {t('auctions.create.previewEmpty')}
        </p>
      )}
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px]">
        <dt className="text-muted">{t('auctions.create.previewStartPrice')}</dt>
        <dd className="m-0 text-right font-semibold text-price tabular-nums">
          {values.startPrice === '' ? '—' : formatMoney(Number(values.startPrice))}
        </dd>
        <dt className="text-muted">{t('auctions.create.previewReservePrice')}</dt>
        <dd className="m-0 text-right font-semibold text-ink tabular-nums">
          {values.reservePrice === '' ? '—' : formatMoney(Number(values.reservePrice))}
          <span className="text-[11px] text-muted ml-1 font-normal">{t('auctions.create.previewConfidential')}</span>
        </dd>
        <dt className="text-muted">{t('auctions.create.previewBidStep')}</dt>
        <dd className="m-0 text-right tabular-nums">+{formatMoney(values.bidIncrement)}</dd>
        <dt className="text-muted">{t('auctions.create.previewOpens')}</dt>
        <dd className="m-0 text-right">{formatSchedule(values.startsAt)}</dd>
        <dt className="text-muted">{t('auctions.create.previewCloses')}</dt>
        <dd className="m-0 text-right">{formatSchedule(values.endsAt)}</dd>
        <dt className="text-muted">{t('auctions.create.previewDuration')}</dt>
        <dd className="m-0 text-right">{durationLabel(minutes, t)}</dd>
      </dl>
    </aside>
  )
}

function CreatedPanel({
  auction,
  product,
  sku,
  onAnother,
}: {
  auction: CreatedAuction
  product: SellerProduct
  sku?: SellerSku
  onAnother: () => void
}) {
  const { t } = useTranslation('seller')
  const attrStr = formatSkuAttributes(sku?.attributes)
  const startsStr = auction.startsAt || auction.startTime
  const endsStr = auction.endsAt || auction.endTime

  return (
    <section aria-labelledby="created-title" className="flex flex-col items-start gap-4 rounded border border-success/40 bg-surface p-4 sm:p-6">
      <div className="flex items-center gap-2">
        <Icon name="check_circle" className="text-[28px] text-success" />
        <h2 id="created-title" className="m-0 text-lg font-semibold">
          {t('auctions.create.createdTitle')}
        </h2>
      </div>
      <p className="m-0 text-sm text-muted">
        <span className="font-medium text-ink">{product.name}</span>
        {sku && (
          <span>
            {' '}(SKU: <strong>{sku.skuCode}</strong>{attrStr ? ` - ${attrStr}` : ''})
          </span>
        )}
        {' '}
        {t('auctions.create.createdDescPrefix', {
          startsAt: startsStr ? formatSchedule(toDateTimeLocal(startsStr)) : '—',
          endsAt: endsStr ? formatSchedule(toDateTimeLocal(endsStr)) : '—',
          startPrice: formatMoney(auction.startPrice),
          reservePrice: formatMoney(auction.reservePrice ?? auction.startPrice),
        })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onAnother}>
          <Icon name="add" className="text-[18px]" />
          {t('auctions.create.scheduleAnother')}
        </Button>
        <Button asChild variant="secondary">
          <Link to={ROUTES.sellerAuctions}>{t('auctions.create.goToAuctions')}</Link>
        </Button>
      </div>
    </section>
  )
}
