import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { sellerFlashDealApi, toApiError } from '@/api'
import TonePill from '@/components/admin/TonePill'
import CountdownChip from '@/components/auction/CountdownChip'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import FlashDealRegistrationDialog from '@/components/seller/FlashDealRegistrationDialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCountdown } from '@/hooks/useCountdown'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { FlashDealRegistration, FlashDealRegistrationState, SellerFlashDealCampaignDetail } from '@/types'
import { dealSoldPercent } from '@/utils/flashDeal'
import {
  canChangeRegistration,
  ineligibleReasonText,
  registrationRuleLabels,
  registrationStateMeta,
  registrationStateOf,
  registrationStatusMeta,
  variantLabelOf,
} from '@/utils/flashDealRegistration'
import { formatDateTime, formatMoney } from '@/utils/format'

// /seller/flash-deals/:campaignId (kế hoạch 23/11): luật của đợt, hạn đăng ký, và các SKU seller đã đăng ký
// (sửa / rút khi còn chờ duyệt, xem lý do khi bị từ chối, xem đã bán bao nhiêu khi đã duyệt).
export default function SellerFlashDealCampaignPage() {
  const { campaignId = '' } = useParams()
  const { showToast } = useToast()
  const detail = useAsync(() => sellerFlashDealApi.getSellerFlashDealCampaign(campaignId), [campaignId])
  const [editing, setEditing] = useState<FlashDealRegistration | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [withdrawing, setWithdrawing] = useState<FlashDealRegistration | null>(null)
  const [withdrawBusy, setWithdrawBusy] = useState(false)

  const campaign = detail.data
  // Đổi nhãn / khoá nút đúng lúc tới giờ mở / đóng đăng ký
  useCountdown(campaign && registrationStateOf(campaign) === 'UPCOMING' ? campaign.registrationOpensAt : campaign?.registrationClosesAt)

  const openCreate = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const confirmWithdraw = async () => {
    if (!withdrawing) return
    setWithdrawBusy(true)
    try {
      await sellerFlashDealApi.withdrawFlashDealRegistration(withdrawing.id)
      showToast({ type: 'success', title: 'Registration withdrawn', message: withdrawing.productName })
      setWithdrawing(null)
      detail.reload()
    } catch (err) {
      showToast({ type: 'error', title: 'Could not withdraw registration', message: toApiError(err).message })
    } finally {
      setWithdrawBusy(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <Breadcrumb
        items={[
          { label: 'Home', to: ROUTES.home },
          { label: 'Seller Hub', to: ROUTES.seller },
          { label: 'Flash deals', to: ROUTES.sellerFlashDeals },
          { label: campaign?.title ?? 'Flash sale' },
        ]}
      />

      {detail.error ? (
        <SectionError error={detail.error} onRetry={detail.reload} />
      ) : !campaign ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <div className="skeleton h-48 rounded" />
          <div className="skeleton h-40 rounded" />
        </div>
      ) : (
        <>
          <CampaignHeader campaign={campaign} onRegister={openCreate} />
          <RegistrationsTable
            campaign={campaign}
            state={registrationStateOf(campaign)}
            onRegister={openCreate}
            onEdit={(reg) => {
              setEditing(reg)
              setDialogOpen(true)
            }}
            onWithdraw={setWithdrawing}
          />
          <FlashDealRegistrationDialog
            campaign={campaign}
            registration={editing}
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            onSaved={() => detail.reload()}
          />
        </>
      )}

      <Dialog open={Boolean(withdrawing)} onOpenChange={(open) => !open && !withdrawBusy && setWithdrawing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Withdraw this registration?</DialogTitle>
            <DialogDescription>
              <strong className="text-ink">{withdrawing?.productName}</strong> will be removed from review. You can register it again while
              registration is open.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="secondary" disabled={withdrawBusy} onClick={() => setWithdrawing(null)}>
              Keep it
            </Button>
            <Button type="button" variant="destructive" disabled={withdrawBusy} onClick={confirmWithdraw}>
              {withdrawBusy ? 'Withdrawing…' : 'Withdraw'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function CampaignHeader({ campaign, onRegister }: { campaign: SellerFlashDealCampaignDetail; onRegister: () => void }) {
  const state = registrationStateOf(campaign)
  const meta = registrationStateMeta(state)
  const canRegister = campaign.canRegister && state === 'OPEN'
  const blocked = state === 'OPEN' && !campaign.canRegister ? ineligibleReasonText(campaign.ineligibleReason, campaign) : null
  const used = campaign.myRegistrations.pending + campaign.myRegistrations.approved

  return (
    <>
      <header className="flex flex-col gap-4 rounded border border-line bg-surface p-4 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">{campaign.title}</h1>
            <TonePill tone={meta.tone}>{meta.label}</TonePill>
          </div>
          <dl className="m-0 grid gap-1.5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Icon name="bolt" className="text-[18px] text-price" />
              <dt className="text-muted">Sale</dt>
              <dd className="m-0 tabular-nums">
                {formatDateTime(campaign.startsAt)} – {formatDateTime(campaign.endsAt)}
              </dd>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Icon name="schedule" className="text-[18px] text-muted" />
              <dt className="text-muted">Registration</dt>
              <dd className="m-0 flex flex-wrap items-center gap-2 tabular-nums">
                {formatDateTime(campaign.registrationOpensAt)} – {formatDateTime(campaign.registrationClosesAt)}
                {state === 'OPEN' && <CountdownChip endTime={campaign.registrationClosesAt} size="sm" short endedLabel="Closed" />}
              </dd>
            </div>
          </dl>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Requirements">
            {registrationRuleLabels(campaign).map((label) => (
              <li key={label} className="rounded-full bg-canvas px-2.5 py-0.5 text-xs text-ink">
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
          <Button type="button" onClick={onRegister} disabled={!canRegister}>
            <Icon name="add" className="text-[18px]" />
            Register a SKU
          </Button>
          <span className="text-xs text-muted tabular-nums">
            {used}/{campaign.maxItemsPerSeller} SKUs used
          </span>
        </div>
      </header>

      {blocked && (
        <aside role="status" className="flex items-start gap-3 rounded border border-amber/50 bg-amber/10 p-4 text-sm">
          <Icon name="warning" className="mt-0.5 shrink-0 text-[20px] text-amber-on-white" />
          <div className="flex flex-col gap-1">
            <p className="m-0 font-semibold">You cannot register for this flash sale</p>
            <p className="m-0 text-muted">{blocked}</p>
            {campaign.ineligibleReason === 'LOW_REPUTATION' || campaign.ineligibleReason === 'SHOP_NOT_ACTIVE' ? (
              <Link to={ROUTES.sellerShop} className="text-action hover:underline">
                Go to shop profile
              </Link>
            ) : null}
          </div>
        </aside>
      )}
    </>
  )
}

function RegistrationsTable({
  campaign,
  state,
  onRegister,
  onEdit,
  onWithdraw,
}: {
  campaign: SellerFlashDealCampaignDetail
  state: FlashDealRegistrationState
  onRegister: () => void
  onEdit: (reg: FlashDealRegistration) => void
  onWithdraw: (reg: FlashDealRegistration) => void
}) {
  const rows = campaign.registrations
  if (rows.length === 0) {
    return (
      <EmptyState
        icon="sell"
        title="You have not registered any SKUs yet"
        description={
          state === 'OPEN'
            ? 'Register a SKU with a flash price and quota. Nexus reviews it before the sale starts.'
            : 'Registration is not open for this flash sale.'
        }
        action={
          campaign.canRegister && state === 'OPEN' ? (
            <Button type="button" onClick={onRegister}>
              Register a SKU
            </Button>
          ) : undefined
        }
        className="rounded border border-line bg-surface p-8"
      />
    )
  }

  return (
    <section aria-label="Your registrations" className="flex flex-col gap-2">
      <h2 className="m-0 text-base font-semibold">Your registrations</h2>
      <div className="overflow-x-auto rounded border border-line bg-surface">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead className="bg-canvas/60 text-xs font-semibold tracking-wide text-muted uppercase">
            <tr>
              <th className="px-4 py-3">Product / SKU</th>
              <th className="px-4 py-3">Flash price</th>
              <th className="px-4 py-3">Units</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((reg) => {
              const status = registrationStatusMeta(reg.status)
              const variant = variantLabelOf(reg.variantAttributes)
              const changeable = canChangeRegistration(reg, state) && campaign.status === 'SCHEDULED'
              return (
                <tr key={reg.id} className="align-top">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={reg.imageUrl || FALLBACK_PRODUCT_IMAGE}
                        alt={reg.productName}
                        className="size-12 shrink-0 rounded border border-line bg-canvas object-cover"
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                        }}
                      />
                      <div className="min-w-0">
                        <p className="m-0 line-clamp-1 font-medium" title={reg.productName}>
                          {reg.productName}
                        </p>
                        <p className="m-0 truncate text-xs text-muted">
                          {variant && `${variant} · `}
                          <span className="font-mono">{reg.skuCode}</span>
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                    <div className="font-semibold text-price">{formatMoney(reg.flashPrice)}</div>
                    <div className="text-xs text-muted">
                      <span className="line-through">{formatMoney(reg.regularPrice)}</span> · -{reg.discountPercent}%
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                    {reg.item ? (
                      <SoldProgress sold={reg.item.soldQty} quota={reg.item.quotaQty} />
                    ) : (
                      <div>{reg.quotaQty.toLocaleString('en-US')} units</div>
                    )}
                    <div className="text-xs text-muted">Max {reg.maxPerBuyer} per buyer</div>
                  </td>
                  <td className="px-4 py-3">
                    <TonePill tone={status.tone}>{status.label}</TonePill>
                    {reg.status === 'REJECTED' && reg.rejectReason && (
                      <p className="m-0 mt-1 max-w-[28ch] text-xs text-ink">“{reg.rejectReason}”</p>
                    )}
                    {reg.status === 'EXPIRED' && <p className="m-0 mt-1 text-xs text-muted">Not reviewed before the sale started.</p>}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {changeable ? (
                      <div className="inline-flex gap-1.5">
                        <Button type="button" size="sm" variant="secondary" onClick={() => onEdit(reg)}>
                          <Icon name="edit" className="text-[16px]" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="text-danger hover:not-disabled:border-danger/60 hover:not-disabled:text-danger"
                          onClick={() => onWithdraw(reg)}
                        >
                          Withdraw
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function SoldProgress({ sold, quota }: { sold: number; quota: number }) {
  const pct = dealSoldPercent(sold, quota)
  return (
    <div className="w-32">
      <div>
        {sold}/{quota} sold
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-canvas">
        <div className={cn('h-full rounded-full', pct >= 90 ? 'bg-danger' : 'bg-action')} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
