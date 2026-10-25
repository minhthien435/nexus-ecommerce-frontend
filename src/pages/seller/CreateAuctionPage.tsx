import { useMemo, useState } from 'react'
import { Form, Formik, useFormikContext, type FormikHelpers } from 'formik'
import { Link } from 'react-router'
import * as Yup from 'yup'
import { isSampleData, sellerApi, toApiError } from '@/api'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import FormField from '@/components/common/FormField'
import Icon from '@/components/common/Icon'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import SellerNav from '@/components/seller/SellerNav'
import SellerReputationGate from '@/components/seller/SellerReputationGate'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import { formatMoney } from '@/utils/format'
import type { CreatedAuction, Product } from '@/types'

// /seller/auctions/new (FE-307, BE NEX-303.1): Seller chọn sản phẩm của mình và lên lịch 1 phiên đấu giá.
// Stitch: nexus_seller_center_auction_management_live_bidding_console (modal "Schedule New Auction Lot").
// Chỉ 2 request: GET sản phẩm của Seller khi mở trang, POST /auctions khi bấm tạo.

// Stitch: giá khởi điểm tối thiểu và các mức bước giá
const MIN_START_PRICE = 50_000
const BID_STEPS = [10_000, 50_000, 100_000, 500_000]
// SRS §configs: AUCTION_MIN_DURATION_MINUTES = 60, AUCTION_MAX_DURATION_HOURS = 168, MAX_ACTIVE_AUCTIONS_PER_SELLER = 5
const MIN_DURATION_MIN = 60
const MAX_DURATION_H = 168
const MAX_ACTIVE_AUCTIONS = 5
// Bắt đầu sớm nhất sau bây giờ bao lâu, để còn thời gian lưu và hiện phiên
const MIN_LEAD_MIN = 5

interface Values {
  productId: string
  startPrice: number | ''
  bidStep: number
  /** Giá trị ô datetime-local: "2026-10-24T09:00" (giờ máy người dùng) */
  startTime: string
  endTime: string
}

const pad = (n: number) => String(n).padStart(2, '0')
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
const minutesBetween = (start: string, end: string) => (new Date(end).getTime() - new Date(start).getTime()) / 60_000

// Mặc định: bắt đầu ở mốc nửa giờ kế tiếp sau 1 giờ nữa, kéo dài 24 giờ
function defaultSchedule() {
  const start = new Date(Date.now() + 60 * 60_000)
  start.setMinutes(start.getMinutes() < 30 ? 30 : 60, 0, 0)
  const end = new Date(start.getTime() + 24 * 60 * 60_000)
  return { startTime: toLocalInput(start), endTime: toLocalInput(end) }
}

function durationLabel(minutes: number) {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—'
  const days = Math.floor(minutes / (60 * 24))
  const hours = Math.floor((minutes % (60 * 24)) / 60)
  const mins = Math.round(minutes % 60)
  return [days && `${days} day${days > 1 ? 's' : ''}`, hours && `${hours} h`, mins && `${mins} min`].filter(Boolean).join(' ')
}

const formatSchedule = (local: string) =>
  local ? new Date(local).toLocaleString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'

const schema = Yup.object({
  productId: Yup.string().required('Choose a product to auction.'),
  startPrice: Yup.number()
    .typeError('Enter a starting price.')
    .required('Enter a starting price.')
    .integer('Use a whole number of đồng.')
    .min(MIN_START_PRICE, `The starting price must be at least ${formatMoney(MIN_START_PRICE)}.`),
  bidStep: Yup.number().oneOf(BID_STEPS).required(),
  startTime: Yup.string()
    .required('Choose when bidding starts.')
    .test('lead', `Start at least ${MIN_LEAD_MIN} minutes from now.`, (v) => !v || new Date(v).getTime() >= Date.now() + MIN_LEAD_MIN * 60_000),
  endTime: Yup.string()
    .required('Choose when bidding ends.')
    .test('min', `An auction must run for at least ${MIN_DURATION_MIN} minutes.`, function (v) {
      return !v || !this.parent.startTime || minutesBetween(this.parent.startTime, v) >= MIN_DURATION_MIN
    })
    .test('max', `An auction can run for at most ${MAX_DURATION_H / 24} days.`, function (v) {
      return !v || !this.parent.startTime || minutesBetween(this.parent.startTime, v) <= MAX_DURATION_H * 60
    }),
})

export default function CreateAuctionPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const products = useAsync(() => (user ? sellerApi.getMyProducts(user.id) : Promise.resolve(null)), [user?.id])
  const [created, setCreated] = useState<{ auction: CreatedAuction; product: Product } | null>(null)
  const initialValues = useMemo<Values>(() => ({ productId: '', startPrice: '', bidStep: BID_STEPS[0], ...defaultSchedule() }), [])

  const items = products.data?.items ?? []

  const submit = async (values: Values, { setErrors }: FormikHelpers<Values>) => {
    try {
      const auction = await sellerApi.createAuction({
        productId: values.productId,
        startPrice: Number(values.startPrice),
        bidStep: values.bidStep,
        startTime: new Date(values.startTime).toISOString(),
        endTime: new Date(values.endTime).toISOString(),
      })
      setCreated({ auction, product: items.find((p) => p.id === values.productId)! })
      showToast({ type: 'success', title: 'Auction scheduled' })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else showToast({ type: 'error', title: 'Could not schedule the auction', message: error.message })
    }
  }

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb
        items={[{ label: 'Home', to: ROUTES.home }, { label: 'Seller center', to: ROUTES.seller }, { label: 'Auctions', to: ROUTES.sellerAuctions }, { label: 'New auction' }]}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <SellerNav />
        <div className="flex min-w-0 flex-col gap-4">
          <header className="rounded border border-line bg-surface p-4 sm:p-6">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">Schedule a new auction</h1>
            <p className="m-0 mt-1 text-sm text-muted">Pick one of your products, set the price rules and choose when bidding opens and closes.</p>
          </header>

          {isSampleData('seller') && <SampleDataNote subject="seller" />}

          <SellerReputationGate>
          {created ? (
            <CreatedPanel auction={created.auction} product={created.product} onAnother={() => setCreated(null)} />
          ) : products.error ? (
            <SectionError error={products.error} onRetry={products.reload} />
          ) : !products.data ? (
            <div className="skeleton h-96" aria-hidden="true" />
          ) : items.length === 0 ? (
            <EmptyState
              icon="inventory_2"
              title="You have no products yet"
              description="Add a product first, then you can put it up for auction."
              action={
                <Button asChild>
                  <Link to={ROUTES.sellerProducts}>Go to my products</Link>
                </Button>
              }
            />
          ) : (
            <Formik initialValues={initialValues} validationSchema={schema} onSubmit={submit}>
              <AuctionForm products={items} />
            </Formik>
          )}
          </SellerReputationGate>
        </div>
      </div>
    </main>
  )
}

function AuctionForm({ products }: { products: Product[] }) {
  const { values, isSubmitting } = useFormikContext<Values>()
  const selected = products.find((p) => p.id === values.productId)
  return (
    <Form noValidate className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-4">
        <section aria-labelledby="product-title" className="rounded border border-line bg-surface p-4 sm:p-6">
          <h2 id="product-title" className="m-0 text-base font-semibold">
            1. Product
          </h2>
          <p className="m-0 mt-0.5 mb-3 text-[13px] text-muted">Only products marked for auction and in stock can be chosen. One unit is held for the winner.</p>
          <ProductPicker products={products} />
        </section>

        <section aria-labelledby="price-title" className="rounded border border-line bg-surface p-4 sm:p-6">
          <h2 id="price-title" className="m-0 mb-3 text-base font-semibold">
            2. Price
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="startPrice" label="Starting price (₫)" type="number" inputMode="numeric" required hint={`At least ${formatMoney(MIN_START_PRICE)}.`} />
            <BidStepField />
          </div>
        </section>

        <section aria-labelledby="schedule-title" className="rounded border border-line bg-surface p-4 sm:p-6">
          <h2 id="schedule-title" className="m-0 mb-3 text-base font-semibold">
            3. Schedule
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="startTime" label="Bidding starts" type="datetime-local" required hint="Your local time." />
            <FormField name="endTime" label="Bidding ends" type="datetime-local" required hint={`From 1 hour to ${MAX_DURATION_H / 24} days.`} />
          </div>
        </section>

        <RulesNote />

        <div className="flex flex-wrap justify-end gap-2">
          <Button asChild variant="secondary">
            <Link to={ROUTES.sellerAuctions}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            <Icon name="gavel" className="text-[18px]" />
            {isSubmitting ? 'Scheduling…' : 'Schedule auction'}
          </Button>
        </div>
      </div>

      <AuctionPreview product={selected} values={values} />
    </Form>
  )
}

// Danh sách sản phẩm của Seller dạng thẻ chọn. Lọc theo tên ngay trên trình duyệt, không gọi thêm API.
function ProductPicker({ products }: { products: Product[] }) {
  const { values, setFieldValue, errors, touched, submitCount } = useFormikContext<Values>()
  const [query, setQuery] = useState('')
  const shown = products.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
  const showError = Boolean(errors.productId && (touched.productId || submitCount > 0))

  const choose = (product: Product) => {
    void setFieldValue('productId', product.id)
    // Gợi ý giá khởi điểm bằng giá đang bán (làm tròn nghìn) nếu Seller chưa nhập
    if (values.startPrice === '') void setFieldValue('startPrice', Math.max(MIN_START_PRICE, Math.floor(product.price / 1000) * 1000))
  }

  return (
    <div className="flex flex-col gap-3">
      {products.length > 6 && (
        <Input type="search" placeholder="Search your products" aria-label="Search your products" value={query} onChange={(e) => setQuery(e.target.value)} />
      )}
      <ul role="radiogroup" aria-label="Product to auction" aria-invalid={showError} className="m-0 grid max-h-[420px] list-none gap-2 overflow-y-auto p-0 sm:grid-cols-2">
        {shown.map((product) => {
          const eligible = product.isAuctionEligible !== false && product.availableQuantity > 0
          const active = values.productId === product.id
          return (
            <li key={product.id}>
              <button
                type="button"
                role="radio"
                aria-checked={active}
                disabled={!eligible}
                onClick={() => choose(product)}
                className={cn(
                  'flex w-full items-center gap-3 rounded border p-2.5 text-left transition-colors',
                  active ? 'border-action bg-brand-tint' : 'border-line bg-surface',
                  eligible ? 'hover:border-action' : 'cursor-not-allowed opacity-55',
                )}
              >
                <img
                  src={product.imageUrl || FALLBACK_PRODUCT_IMAGE}
                  alt=""
                  loading="lazy"
                  className="size-14 shrink-0 rounded border border-line bg-white object-cover"
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                  }}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="line-clamp-2 text-[13px] font-medium text-ink">{product.name}</span>
                  <span className="text-xs text-muted tabular-nums">
                    {eligible ? `${formatMoney(product.price)} · ${product.availableQuantity} in stock` : 'Not available for auction'}
                  </span>
                </span>
                {active && <Icon name="check_circle" className="shrink-0 text-[20px] text-action" />}
              </button>
            </li>
          )
        })}
        {shown.length === 0 && <li className="text-sm text-muted">No products match "{query}".</li>}
      </ul>
      {showError && <p className="m-0 text-xs font-medium text-danger">{errors.productId}</p>}
    </div>
  )
}

function BidStepField() {
  const { values, setFieldValue } = useFormikContext<Values>()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="field-bidStep" className="text-[13px] font-semibold text-ink">
        Bid step <span className="text-danger">*</span>
      </label>
      <NativeSelect id="field-bidStep" name="bidStep" value={values.bidStep} onChange={(e) => void setFieldValue('bidStep', Number(e.target.value))}>
        {BID_STEPS.map((step) => (
          <option key={step} value={step}>
            {formatMoney(step)}
          </option>
        ))}
      </NativeSelect>
      <p className="m-0 text-xs text-muted">Each new bid must be at least this much higher.</p>
    </div>
  )
}

// Luật đấu giá cho Seller biết trước khi tạo (SRS + kế hoạch BE Sprint 3.2)
function RulesNote() {
  return (
    <aside aria-label="Auction rules" className="flex gap-3 rounded border border-amber/40 bg-amber/10 p-4 text-[13px] text-ink">
      <Icon name="shield" className="shrink-0 text-[20px] text-amber-on-white" />
      <ul className="m-0 flex list-disc flex-col gap-1 pl-4">
        <li>Bids placed in the last 30 seconds add 60 seconds to the clock, up to 10 times.</li>
        <li>You can have up to {MAX_ACTIVE_AUCTIONS} auctions running at once, and one auction per product.</li>
        <li>Once bidding starts, the auction cannot be edited or withdrawn.</li>
        <li>The winner has 48 hours to pay.</li>
      </ul>
    </aside>
  )
}

function AuctionPreview({ product, values }: { product?: Product; values: Values }) {
  const minutes = minutesBetween(values.startTime, values.endTime)
  return (
    <aside aria-label="Auction preview" className="flex flex-col gap-3 rounded border border-line bg-surface p-4 xl:sticky xl:top-24">
      <p className="m-0 text-xs font-semibold tracking-[0.08em] text-muted uppercase">Preview</p>
      {product ? (
        <div className="flex gap-3">
          <img src={product.imageUrl || FALLBACK_PRODUCT_IMAGE} alt="" className="size-16 shrink-0 rounded border border-line bg-white object-cover" />
          <p className="m-0 line-clamp-3 text-[13px] font-medium">{product.name}</p>
        </div>
      ) : (
        <p className="m-0 rounded border border-dashed border-line p-4 text-center text-[13px] text-muted">Choose a product to see the preview.</p>
      )}
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px]">
        <dt className="text-muted">Starting price</dt>
        <dd className="m-0 text-right font-semibold text-price tabular-nums">{values.startPrice === '' ? '—' : formatMoney(Number(values.startPrice))}</dd>
        <dt className="text-muted">Bid step</dt>
        <dd className="m-0 text-right tabular-nums">+{formatMoney(values.bidStep)}</dd>
        <dt className="text-muted">Opens</dt>
        <dd className="m-0 text-right">{formatSchedule(values.startTime)}</dd>
        <dt className="text-muted">Closes</dt>
        <dd className="m-0 text-right">{formatSchedule(values.endTime)}</dd>
        <dt className="text-muted">Duration</dt>
        <dd className="m-0 text-right">{durationLabel(minutes)}</dd>
      </dl>
    </aside>
  )
}

function CreatedPanel({ auction, product, onAnother }: { auction: CreatedAuction; product: Product; onAnother: () => void }) {
  return (
    <section aria-labelledby="created-title" className="flex flex-col items-start gap-4 rounded border border-success/40 bg-surface p-4 sm:p-6">
      <div className="flex items-center gap-2">
        <Icon name="check_circle" className="text-[28px] text-success" />
        <h2 id="created-title" className="m-0 text-lg font-semibold">
          Auction scheduled
        </h2>
      </div>
      <p className="m-0 text-sm text-muted">
        <span className="font-medium text-ink">{product.name}</span> opens for bidding on {formatSchedule(toLocalInput(new Date(auction.startTime)))} and closes on{' '}
        {formatSchedule(toLocalInput(new Date(auction.endTime)))}. Starting price {formatMoney(auction.startPrice)}, bid step {formatMoney(auction.bidStep)}.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onAnother}>
          <Icon name="add" className="text-[18px]" />
          Schedule another
        </Button>
        <Button asChild variant="secondary">
          <Link to={ROUTES.auctions}>See live auctions</Link>
        </Button>
      </div>
    </section>
  )
}
