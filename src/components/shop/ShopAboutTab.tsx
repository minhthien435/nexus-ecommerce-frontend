import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import { currentIntlLocale } from '@/utils/format'
import type { ShopProfile } from '@/types'

interface ShopAboutTabProps {
  shop: ShopProfile
}

function formatDate(isoString: string, fallback: string): string {
  try {
    return new Date(isoString).toLocaleDateString(currentIntlLocale(), {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return fallback
  }
}

export default function ShopAboutTab({ shop }: ShopAboutTabProps) {
  const { t } = useTranslation('shop')
  const trustLabel =
    shop.trustLevel === 'VIP' || shop.trustLevel === 'GOLD' || shop.trustLevel === 'SILVER' || shop.trustLevel === 'STANDARD'
      ? t(`about.trustTier.${shop.trustLevel}` as 'about.trustTier.STANDARD')
      : shop.trustLevel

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
                {t('about.statementEyebrow')}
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
              {t('about.aboutTitle', { name: shop.name })}
            </h3>
            <div className="prose prose-sm dark:prose-invert max-w-none text-text-secondary leading-relaxed space-y-3 text-sm">
              <p>{shop.description || t('about.defaultDescription')}</p>
            </div>
          </div>

          {/* 3. Guarantees & Buyer Protection Policies (Stitch design standards) */}
          <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
            <h3 className="mb-4 text-base font-semibold text-ink flex items-center gap-2">
              <Icon name="shield" className="text-emerald-600 text-[20px]" />
              {t('about.policiesTitle')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-line bg-canvas p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-ink font-medium text-sm">
                  <Icon name="verified" className="text-emerald-600 text-[18px]" />
                  <span>{t('about.policies.authenticTitle')}</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  {t('about.policies.authenticDesc')}
                </p>
              </div>

              <div className="rounded-lg border border-line bg-canvas p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-ink font-medium text-sm">
                  <Icon name="security" className="text-blue-600 text-[18px]" />
                  <span>{t('about.policies.escrowTitle')}</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  {t('about.policies.escrowDesc')}
                </p>
              </div>

              <div className="rounded-lg border border-line bg-canvas p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-ink font-medium text-sm">
                  <Icon name="local_shipping" className="text-amber-600 text-[18px]" />
                  <span>{t('about.policies.shippingTitle')}</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  {t('about.policies.shippingDesc')}
                </p>
              </div>

              <div className="rounded-lg border border-line bg-canvas p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-ink font-medium text-sm">
                  <Icon name="replay" className="text-purple-600 text-[18px]" />
                  <span>{t('about.policies.returnTitle')}</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  {t('about.policies.returnDesc')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 4. Operational & Fulfillment Specs (1 col on lg) */}
        <div className="space-y-6">
          <div className="rounded-xl border border-line bg-surface p-6 shadow-xs space-y-4">
            <h3 className="text-base font-semibold text-ink">{t('about.fulfillmentTitle')}</h3>

            <div className="space-y-3.5 text-sm">
              <div className="flex items-start gap-3">
                <Icon name="location_on" className="text-action shrink-0 text-[20px] mt-0.5" />
                <div>
                  <span className="block text-xs text-muted font-medium">{t('about.warehouseLabel')}</span>
                  <span className="text-ink font-medium">{shop.warehouseAddress || t('about.defaultWarehouse')}</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Icon name="bolt" className="text-amber-500 shrink-0 text-[20px] mt-0.5" />
                <div>
                  <span className="block text-xs text-muted font-medium">{t('about.responseRateLabel')}</span>
                  <span className="text-ink font-medium">{t('about.responseRateValue')}</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Icon name="verified_user" className="text-emerald-600 shrink-0 text-[20px] mt-0.5" />
                <div>
                  <span className="block text-xs text-muted font-medium">{t('about.trustLevelLabel')}</span>
                  <span className="text-ink font-medium">
                    {t('about.trustLevelValue', { level: trustLabel, score: shop.reputationScore })}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Icon name="event" className="text-blue-500 shrink-0 text-[20px] mt-0.5" />
                <div>
                  <span className="block text-xs text-muted font-medium">{t('about.memberSinceLabel')}</span>
                  <span className="text-ink font-medium">{formatDate(shop.createdAt, t('about.joinedRecently'))}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
