import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { sellerFlashDealApi } from '@/api'
import TonePill from '@/components/admin/TonePill'
import CountdownChip from '@/components/auction/CountdownChip'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/lib/utils'
import type { FlashDealRegistrationState, SellerFlashDealCampaign } from '@/types'
import {
  ineligibleReasonI18n,
  registrationRuleLabelsI18n,
  registrationStateI18n,
  registrationStateOf,
} from '@/utils/flashDealRegistration'
import { formatDateTime } from '@/utils/format'

const LIMIT = 10

const TABS: { state: FlashDealRegistrationState; icon: string }[] = [
  { state: 'OPEN', icon: 'bolt' },
  { state: 'UPCOMING', icon: 'schedule' },
  { state: 'CLOSED', icon: 'history' },
]

const isState = (value: string | null): value is FlashDealRegistrationState => TABS.some((t) => t.state === value)

// /seller/flash-deals (kế hoạch 23/11): các đợt Flash Sale nhận đăng ký, chia tab theo giai đoạn đăng ký.
// Tab và trang nằm trên URL (?state=UPCOMING&page=2) nên F5 / Back giữ nguyên.
export default function SellerFlashDealsPage() {
  const { t } = useTranslation('seller')
  const [params, setParams] = useSearchParams()
  const rawState = params.get('state')?.toUpperCase() ?? null
  const state: FlashDealRegistrationState = isState(rawState) ? rawState : 'OPEN'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const tab = TABS.find((tabItem) => tabItem.state === state) ?? TABS[0]

  const campaigns = useAsync(() => sellerFlashDealApi.listSellerFlashDealCampaigns({ state, page, limit: LIMIT }), [state, page])

  const update = (patch: Record<string, string | undefined>) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      return next
    })

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <Breadcrumb
        items={[
          { label: t('common.home'), to: ROUTES.home },
          { label: t('hubLabel'), to: ROUTES.seller },
          { label: t('flashDeals.list.breadcrumb') },
        ]}
      />

      <header className="flex flex-col gap-1 rounded border border-line bg-surface p-4 sm:p-6">
        <h1 className="m-0 flex items-center gap-2 text-xl font-semibold sm:text-2xl">
          <Icon name="bolt" className="text-[26px] text-price" />
          {t('flashDeals.list.title')}
        </h1>
        <p className="m-0 max-w-[75ch] text-sm text-muted">{t('flashDeals.list.subtitle')}</p>
      </header>

      <nav
        aria-label={t('flashDeals.list.tabsAria')}
        className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((tabItem) => (
          <button
            key={tabItem.state}
            type="button"
            aria-current={state === tabItem.state ? 'page' : undefined}
            onClick={() => update({ state: tabItem.state === 'OPEN' ? undefined : tabItem.state.toLowerCase(), page: undefined })}
            className={cn(
              '-mb-px cursor-pointer border-0 border-b-2 bg-transparent px-4 py-2.5 text-sm font-medium whitespace-nowrap',
              state === tabItem.state ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {t(`flashDeals.list.tabs.${tabItem.state}.label` as never)}
          </button>
        ))}
      </nav>

      {campaigns.error ? (
        <SectionError error={campaigns.error} onRetry={campaigns.reload} />
      ) : !campaigns.data ? (
        <div className="grid gap-3 md:grid-cols-2" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton h-52 rounded" />
          ))}
        </div>
      ) : campaigns.data.items.length === 0 ? (
        <EmptyState
          icon={tab.icon}
          title={t(`flashDeals.list.tabs.${tab.state}.emptyTitle` as never)}
          description={t(`flashDeals.list.tabs.${tab.state}.emptyDesc` as never)}
          className="rounded border border-line bg-surface p-8 sm:p-12"
        />
      ) : (
        <>
          <div className={cn('grid gap-3 md:grid-cols-2', campaigns.loading && 'opacity-60')}>
            {campaigns.data.items.map((campaign) => (
              <CampaignCard key={campaign.id} campaign={campaign} />
            ))}
          </div>
          <Pagination meta={campaigns.data.meta} onPageChange={(next) => update({ page: next > 1 ? String(next) : undefined })} />
        </>
      )}
    </div>
  )
}

function CampaignCard({ campaign }: { campaign: SellerFlashDealCampaign }) {
  const { t } = useTranslation('seller')
  // Đổi giai đoạn đúng lúc tới giờ mở / đóng đăng ký, không phải tải lại
  const liveState = registrationStateOf(campaign)
  useCountdown(liveState === 'UPCOMING' ? campaign.registrationOpensAt : campaign.registrationClosesAt)
  const state = registrationStateOf(campaign)
  const meta = registrationStateI18n(state)
  const { pending, approved, rejected } = campaign.myRegistrations
  const used = pending + approved
  const canRegister = campaign.canRegister && state === 'OPEN'
  const blocked = state === 'OPEN' && !campaign.canRegister ? ineligibleReasonI18n(campaign.ineligibleReason, campaign) : null

  return (
    <article className="flex flex-col gap-3 rounded border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="m-0 text-base leading-snug font-semibold">
          <Link to={ROUTES.sellerFlashDeal(campaign.id)} className="text-ink hover:text-action hover:underline">
            {campaign.title}
          </Link>
        </h2>
        <TonePill tone={meta.tone}>{t(meta.key as never)}</TonePill>
      </div>

      <dl className="m-0 grid gap-1.5 text-sm">
        <div className="flex items-center gap-2">
          <Icon name="bolt" className="text-[18px] text-price" />
          <dt className="text-muted">{t('flashDeals.list.sale')}</dt>
          <dd className="m-0 tabular-nums">
            {formatDateTime(campaign.startsAt)} – {formatDateTime(campaign.endsAt)}
          </dd>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Icon name="schedule" className="text-[18px] text-muted" />
          {state === 'UPCOMING' ? (
            <>
              <dt className="text-muted">{t('flashDeals.list.registrationOpens')}</dt>
              <dd className="m-0 tabular-nums">{formatDateTime(campaign.registrationOpensAt)}</dd>
            </>
          ) : state === 'OPEN' ? (
            <>
              <dt className="text-muted">{t('flashDeals.list.registerBy')}</dt>
              <dd className="m-0 flex items-center gap-2 tabular-nums">
                {formatDateTime(campaign.registrationClosesAt)}
                <CountdownChip endTime={campaign.registrationClosesAt ?? ''} size="sm" short />
              </dd>
            </>
          ) : (
            <>
              <dt className="text-muted">{t('flashDeals.list.registrationClosed')}</dt>
              <dd className="m-0 tabular-nums">{formatDateTime(campaign.registrationClosesAt)}</dd>
            </>
          )}
        </div>
      </dl>

      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label={t('flashDeals.list.requirementsAria')}>
        {registrationRuleLabelsI18n(campaign).map((rule) => (
          <li key={`${rule.key}-${JSON.stringify(rule.params ?? {})}`} className="rounded-full bg-canvas px-2.5 py-0.5 text-xs text-ink">
            {rule.params ? t(rule.key as never, rule.params) : t(rule.key as never)}
          </li>
        ))}
      </ul>

      <p className="m-0 text-sm text-muted">
        <span className="font-semibold text-ink tabular-nums">
          {used}/{campaign.maxItemsPerSeller}
        </span>{' '}
        {t('flashDeals.list.skusRegistered')}
        {used + rejected > 0 && (
          <>
            {' · '}
            {[
              pending > 0 && t('flashDeals.list.pendingCount', { count: pending }),
              approved > 0 && t('flashDeals.list.approvedCount', { count: approved }),
              rejected > 0 && t('flashDeals.list.rejectedCount', { count: rejected }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </>
        )}
      </p>

      {blocked && (
        <p className="m-0 flex items-start gap-1.5 rounded bg-amber/10 px-3 py-2 text-xs text-ink">
          <Icon name="info" className="mt-px text-[16px] text-amber-on-white" />
          {blocked.params ? t(blocked.key as never, blocked.params) : t(blocked.key as never)}
        </p>
      )}

      <div className="mt-auto flex justify-end">
        <Button asChild size="sm" variant={canRegister ? 'default' : 'secondary'}>
          <Link to={ROUTES.sellerFlashDeal(campaign.id)}>
            {canRegister ? t('flashDeals.list.registerSkusBtn') : t('flashDeals.list.viewDetailsBtn')}
          </Link>
        </Button>
      </div>
    </article>
  )
}
