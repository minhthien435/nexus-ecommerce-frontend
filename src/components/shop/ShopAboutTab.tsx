import Icon from '@/components/common/Icon'
import type { ShopProfile } from '@/types'

interface ShopAboutTabProps {
  shop: ShopProfile
}

function formatDate(isoString: string): string {
  try {
    return new Date(isoString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return 'Recently'
  }
}

export default function ShopAboutTab({ shop }: ShopAboutTabProps) {
  return (
    <div className="space-y-6">
      {/* 1. Headline / Philosophy Banner */}
      {shop.headline && (
        <div className="rounded-xl border border-line bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-transparent p-6 dark:from-orange-500/20 dark:via-transparent">
          <div className="flex items-start gap-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-action text-white">
              <Icon name="storefront" className="text-xl" />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-action">
                Shop Statement & Philosophy
              </span>
              <p className="text-base sm:text-lg font-medium text-ink italic leading-relaxed">
                "{shop.headline}"
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 2. Detailed About Description (2 cols on lg) */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
            <h3 className="mb-4 text-base font-semibold text-ink flex items-center gap-2">
              <Icon name="info" className="text-action text-[20px]" />
              About {shop.name}
            </h3>
            <div className="prose prose-sm dark:prose-invert max-w-none text-text-secondary leading-relaxed space-y-3 text-sm">
              <p>{shop.description || 'Welcome to our official storefront on Nexus!'}</p>
            </div>
          </div>

          {/* 3. Guarantees & Buyer Protection Policies (Stitch design standards) */}
          <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
            <h3 className="mb-4 text-base font-semibold text-ink flex items-center gap-2">
              <Icon name="shield" className="text-emerald-600 text-[20px]" />
              Store Policies & Guarantees
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-line bg-canvas p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-ink font-medium text-sm">
                  <Icon name="verified" className="text-emerald-600 text-[18px]" />
                  <span>100% Authentic Quality</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Every piece is verified for authenticity, craftsmanship, and condition before shipment.
                </p>
              </div>

              <div className="rounded-lg border border-line bg-canvas p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-ink font-medium text-sm">
                  <Icon name="security" className="text-blue-600 text-[18px]" />
                  <span>Escrow Protection</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Payment is held securely by Nexus Escrow until you inspect and approve your delivery.
                </p>
              </div>

              <div className="rounded-lg border border-line bg-canvas p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-ink font-medium text-sm">
                  <Icon name="local_shipping" className="text-amber-600 text-[18px]" />
                  <span>Insured Shipping</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Fragile and high-value orders are packed under camera with 100% loss/damage insurance.
                </p>
              </div>

              <div className="rounded-lg border border-line bg-canvas p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-ink font-medium text-sm">
                  <Icon name="replay" className="text-purple-600 text-[18px]" />
                  <span>7-Day Hassle-Free Return</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Full refund or exchange within 7 days if the item differs from described condition.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 4. Operational & Fulfillment Specs (1 col on lg) */}
        <div className="space-y-6">
          <div className="rounded-xl border border-line bg-surface p-6 shadow-xs space-y-4">
            <h3 className="text-base font-semibold text-ink">Fulfillment Details</h3>

            <div className="space-y-3.5 text-sm">
              <div className="flex items-start gap-3">
                <Icon name="location_on" className="text-action shrink-0 text-[20px] mt-0.5" />
                <div>
                  <span className="block text-xs text-muted font-medium">Warehouse & Dispatch:</span>
                  <span className="text-ink font-medium">{shop.warehouseAddress || 'Main Hub, Vietnam'}</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Icon name="bolt" className="text-amber-500 shrink-0 text-[20px] mt-0.5" />
                <div>
                  <span className="block text-xs text-muted font-medium">Chat Response Rate:</span>
                  <span className="text-ink font-medium">99% (within minutes)</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Icon name="verified_user" className="text-emerald-600 shrink-0 text-[20px] mt-0.5" />
                <div>
                  <span className="block text-xs text-muted font-medium">Platform Trust Level:</span>
                  <span className="text-ink font-medium">
                    {shop.trustLevel} Store ({shop.reputationScore}/100)
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Icon name="event" className="text-blue-500 shrink-0 text-[20px] mt-0.5" />
                <div>
                  <span className="block text-xs text-muted font-medium">Member Since:</span>
                  <span className="text-ink font-medium">{formatDate(shop.createdAt)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
