import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { catalogApi, isApiError } from '@/api'
import ProductGallery from '@/components/catalog/ProductGallery'
import QuantityInput from '@/components/catalog/QuantityInput'
import SellerCard from '@/components/catalog/SellerCard'
import VariantPicker from '@/components/catalog/VariantPicker'
import Breadcrumb from '@/components/common/Breadcrumb'
import Icon from '@/components/common/Icon'
import Section, { SectionError } from '@/components/common/Section'
import FlashDealPanel from '@/components/flashDeal/FlashDealPanel'
import ProductCard from '@/components/product/ProductCard'
import WishlistButton from '@/components/product/WishlistButton'
import ProductReviewsSection from '@/components/review/ProductReviewsSection'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useCountdown } from '@/hooks/useCountdown'
import { useShopActions } from '@/hooks/useShopActions'
import NotFoundPage from '@/pages/errors/NotFoundPage'
import type { ProductDetail } from '@/types'
import { categoryNameById } from '@/utils/category'
import { formatCompact, formatMoney } from '@/utils/format'
import { flashDealQuantityCap, isFlashDealLive } from '@/utils/flashDeal'
import { defaultSelection, findSku, type SkuSelection } from '@/utils/sku'

// /product/:slug: ảnh, giá theo SKU, chọn biến thể, số lượng, người bán, thêm vào giỏ (FE-206, NEX-202 AC-5, NEX-203)
export default function ProductDetailPage() {
  const { slug = '' } = useParams()
  const { data, error, loading, reload } = useAsync(() => catalogApi.getProductBySlug(slug), [slug])

  if (error) {
    // Slug không tồn tại (hoặc sản phẩm đã ẩn) thì hiện 404
    if (isApiError(error) && error.statusCode === 404) return <NotFoundPage />
    return (
      <main className="page-container py-6">
        <SectionError error={error} onRetry={reload} />
      </main>
    )
  }
  if (!data || loading) return <ProductDetailSkeleton />
  // key: đổi sản phẩm (bấm sản phẩm tương tự) thì chọn lại SKU, số lượng từ đầu
  return <ProductView key={data.id} product={data} />
}

function ProductView({ product }: { product: ProductDetail }) {
  const { t, i18n } = useTranslation('catalog')
  const navigate = useNavigate()
  const { addToCart } = useShopActions()
  const { user } = useAuth()
  // Cây danh mục để tra tên tiếng Việt (nameVi) theo product.category.id; chưa tải xong thì hiện tên BE trả kèm
  const categories = useAsync(() => catalogApi.getCategories(), [])
  // Sản phẩm của chính shop mình: người bán không được tự mua (BE 403 CANNOT_BUY_OWN_PRODUCT)
  const isOwnProduct = Boolean(user && product.seller.id === user.id)
  const [selection, setSelection] = useState<SkuSelection>(() => defaultSelection(product.skus))
  const [quantity, setQuantity] = useState(1)
  const [image, setImage] = useState(() => findSku(product.skus, selection)?.imageUrl || product.imageUrl)
  const [adding, setAdding] = useState(false)

  const sku = findSku(product.skus, selection)
  // Không còn SKU nào bán: không có giá để hiện, khoá mua
  const unavailable = product.skus.length === 0
  const stock =product.status === 'OUT_OF_STOCK' ? 0 : (sku?.availableQuantity ?? 0)
  const soldOut = stock <= 0
  // Flash Deal của SKU đang chọn (FE-FD-01). useCountdown chạy lại mỗi giây để hết giờ là quay về giá thường ngay
  useCountdown(sku?.activeFlashDeal?.endsAt)
  const flashDeal = isFlashDealLive(sku?.activeFlashDeal) ? sku?.activeFlashDeal : null
  const maxQuantity = flashDealQuantityCap(stock, flashDeal)
  const price = sku?.price ?? product.price
  const currency = sku?.currency ?? product.currency
  const originalPrice = sku ? sku.originalPrice : product.originalPrice
  const discount = originalPrice && originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0
  const images = [...new Set([...product.images, ...product.skus.map((s) => s.imageUrl).filter((url): url is string => Boolean(url))])]

  const changeSelection = (next: SkuSelection) => {
    setSelection(next)
    const nextSku = findSku(product.skus, next)
    if (nextSku?.imageUrl) setImage(nextSku.imageUrl)
    const nextDeal = isFlashDealLive(nextSku?.activeFlashDeal) ? nextSku?.activeFlashDeal : null
    setQuantity((q) => Math.min(q, Math.max(1, flashDealQuantityCap(nextSku?.availableQuantity ?? 1, nextDeal))))
  }

  const add = async (goToCart: boolean) => {
    if (!sku || soldOut) return
    setAdding(true)
    const added = await addToCart(product, { sku, quantity })
    setAdding(false)
    if (added && goToCart) navigate(ROUTES.cart)
  }

  const crumbs = [
    { label: t('nav.home', { ns: 'common' }), to: ROUTES.home },
    ...(product.category
      ? [
          {
            label: categoryNameById(categories.data ?? [], product.category.id, i18n.language, product.category.name),
            to: `${ROUTES.search}?categoryId=${product.category.id}`,
          },
        ]
      : []),
    { label: product.name },
  ]
  const similarItems: ProductDetail[] = []

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb items={crumbs} />

      <section className="grid gap-6 rounded border border-line bg-surface p-4 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <ProductGallery images={images} activeImage={image} onSelect={setImage} name={product.name} soldOut={soldOut} />

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-2">
            {product.brand && <p className="m-0 text-xs font-semibold tracking-wide text-action uppercase">{product.brand}</p>}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className="m-0 min-w-0 flex-1 text-xl leading-snug font-semibold sm:text-2xl">{product.name}</h1>
              {!isOwnProduct && <WishlistButton product={product} variant="outline" className="shrink-0" />}
            </div>
            <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
              {product.reviewCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <span className="text-amber" aria-hidden="true">
                    ★
                  </span>
                  <span className="font-semibold text-ink">{product.rating.toFixed(1)}</span>{t('product.reviews', { count: product.reviewCount, formattedCount: formatCompact(product.reviewCount) })}
                </span>
              )}
              {product.soldCount > 0 && <span>{t('soldCount', { ns: 'common', amount: formatCompact(product.soldCount) })}</span>}
              <span className="inline-flex items-center gap-1 text-success">
                <Icon name="verified_user" className="text-[16px]" />
                {t('product.escrowProtected')}
              </span>
            </p>
          </div>

          {unavailable ? (
            <div className="flex flex-col gap-0.5 rounded bg-canvas px-4 py-3">
              <p className="m-0 text-lg font-semibold text-ink">{t('product.unavailable')}</p>
              <p className="m-0 text-[13px] text-muted">{t('product.unavailableText')}</p>
            </div>
          ) : (
            <>
              {flashDeal ? (
                <FlashDealPanel deal={flashDeal} currency={currency} />
              ) : (
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded bg-canvas px-4 py-3">
                  <span className="text-3xl font-bold text-price tabular-nums">{formatMoney(price, currency)}</span>
                  {discount > 0 && (
                    <>
                      <span className="text-sm text-muted tabular-nums line-through">{formatMoney(originalPrice, currency)}</span>
                      <span className="rounded bg-price px-1.5 py-0.5 text-xs font-bold text-white">-{discount}%</span>
                    </>
                  )}
                </div>
              )}

              <VariantPicker skus={product.skus} selection={selection} onChange={changeSelection} />

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[13px] text-muted">{t('product.quantity')}</span>
                <QuantityInput value={quantity} max={maxQuantity} onChange={setQuantity} disabled={soldOut} />
                <span className={soldOut ? 'text-[13px] font-semibold text-danger' : 'text-[13px] text-muted'} aria-live="polite">
                  {soldOut ? t('product.outOfStock') : t(stock <= 10 ? 'product.onlyLeft' : 'product.inStock', { count: stock })}
                </span>
                {flashDeal && !soldOut && (
                  <span className="inline-flex items-center gap-1 rounded bg-price/10 px-2 py-0.5 text-xs font-semibold text-price">
                    <Icon name="bolt" className="text-[14px]" />
                    {t('product.maxPerBuyer', { count: flashDeal.maxPerBuyer })}
                  </span>
                )}
              </div>
            </>
          )}

          {/* BR-03: hết hàng thì khoá nút mua nhưng vẫn hiện trang. Chủ shop thì thay bằng lối vào Seller Hub */}
          {isOwnProduct ? (
            <div className="flex flex-col gap-3 rounded border border-line bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="m-0 flex items-start gap-2 text-sm text-ink">
                <Icon name="storefront" className="text-[20px] text-action" />
                <span>
                  <strong>{t('product.ownTitle')}</strong> {t('product.ownText')}
                </span>
              </p>
              <Button asChild variant="secondary" size="sm" className="shrink-0">
                <Link to={ROUTES.sellerProducts}>{t('product.manage')}</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Button variant="secondary" size="lg" disabled={soldOut || adding} onClick={() => add(false)} className="border-action text-action">
                <Icon name="add_shopping_cart" className="text-[20px]" />
                {t('product.addToCart')}
              </Button>
              <Button size="lg" disabled={soldOut || adding} onClick={() => add(true)}>
                {t('product.buyNow')}
              </Button>
            </div>
          )}

          <ul className="m-0 grid list-none grid-cols-2 gap-2 border-t border-line p-0 pt-4 text-xs text-muted sm:grid-cols-4">
            {[
              ['replay', t('product.returns')],
              ['verified', t('product.genuine')],
              ['local_shipping', product.freeShipping ? t('product.freeShipping') : t('product.nationwide')],
              ['shield', t('product.escrowPayment')],
            ].map(([icon, label]) => (
              <li key={label} className="flex items-center gap-1.5">
                <Icon name={icon} className="text-[18px] text-action" />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {(product.seller.shopName || product.shopSlug) && (
        <SellerCard
          seller={product.seller}
          shopSlug={product.shopSlug}
          productSlug={product.slug}
          isOwnProduct={isOwnProduct}
        />
      )}

      {(product.description || product.specs.length > 0) && (
        <section className="grid gap-6 rounded border border-line bg-surface p-4 sm:p-6 lg:grid-cols-2">
          {product.description && (
            <div>
              <h2 className="m-0 mb-2 text-lg font-semibold">{t('product.description')}</h2>
              <p className="m-0 text-sm leading-relaxed whitespace-pre-line text-ink">{product.description}</p>
            </div>
          )}
          {product.specs.length > 0 && (
            <div>
              <h2 className="m-0 mb-2 text-lg font-semibold">{t('product.specs')}</h2>
              <dl className="m-0 divide-y divide-line rounded border border-line text-sm">
                {product.specs.map((spec) => (
                  <div key={spec.label} className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 px-3 py-2">
                    <dt className="text-muted">{spec.label}</dt>
                    <dd className="m-0">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      )}

      <ProductReviewsSection
        productSlug={product.slug}
        productRating={product.rating}
        productReviewCount={product.reviewCount}
        shopName={product.seller.shopName}
        canReply={isOwnProduct}
      />

      {similarItems.length > 0 && (
        <Section title={t('product.similar')}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {similarItems.map((item) => (
              <ProductCard key={item.id} product={item} onAddToCart={addToCart} />
            ))}
          </div>
        </Section>
      )}
    </main>
  )
}

function ProductDetailSkeleton() {
  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6" aria-busy="true">
      <div className="skeleton h-4 w-64" />
      <section className="grid gap-6 rounded border border-line bg-surface p-4 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="skeleton aspect-square" />
        <div className="flex flex-col gap-3">
          <div className="skeleton h-7 w-3/4" />
          <div className="skeleton h-4 w-1/3" />
          <div className="skeleton h-14" />
          <div className="skeleton h-9 w-2/3" />
          <div className="skeleton h-11" />
        </div>
      </section>
    </main>
  )
}
