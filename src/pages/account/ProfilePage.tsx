import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import AccountSidebar from '@/components/account/AccountSidebar'
import AddressBook from '@/components/account/AddressBook'
import ChangePasswordForm from '@/components/account/ChangePasswordForm'
import ProfileForm from '@/components/account/ProfileForm'
import Breadcrumb from '@/components/common/Breadcrumb'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { PROFILE_COMPLETION_REWARD_POINTS, TRUST_LEVELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { canOpenShop } from '@/constants/staff'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import type { User } from '@/types'
import { scrollToSection, scrollToTop } from '@/utils/scroll'

// /account/profile (FE-209): hồ sơ, uy tín, đổi mật khẩu, sổ địa chỉ. Stitch: nexus_buyer_profile_account_settings.
// Route nằm trong ProtectedRoute nên luôn có user.
export default function ProfilePage() {
  const { user } = useAuth()
  const { hash } = useLocation()

  // React Router đổi URL nhưng không tự cuộn tới #id (ví dụ /account/profile#addresses): cuộn bằng tay.
  // Chỉ cuộn khi # đổi (không cuộn khi user cập nhật sau lúc lưu hồ sơ); bỏ # thì về đầu trang.
  const lastHash = useRef<string | null>(null)
  const ready = Boolean(user)
  useEffect(() => {
    if (!ready || lastHash.current === hash) return
    const firstLoad = lastHash.current === null
    lastHash.current = hash
    if (hash) scrollToSection(hash)
    else if (!firstLoad) scrollToTop()
  }, [hash, ready])

  if (!user) return null

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb items={[{ label: 'Home', to: ROUTES.home }, { label: 'My account' }, { label: 'Profile & settings' }]} />
      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <AccountSidebar user={user} />
        <div className="flex min-w-0 flex-col gap-4">
          <header className="rounded border border-line bg-surface p-4 sm:p-6">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">Profile &amp; account settings</h1>
            <p className="m-0 mt-1 text-sm text-muted">Manage your personal information, password and delivery addresses.</p>
          </header>
          {canOpenShop(user.roles) && (
            <section aria-labelledby="sell-on-nexus-title" className="rounded border border-brand/40 bg-brand-tint/40 p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded bg-brand/15 text-action">
                    <Icon name="storefront" className="text-[22px]" />
                  </div>
                  <div>
                    <h2 id="sell-on-nexus-title" className="m-0 text-base font-semibold text-ink">
                      Start selling on Nexus
                    </h2>
                    <p className="m-0 mt-0.5 text-[13px] text-muted">
                      Open your shop in 3 steps to list fixed-price products, import via CSV, and host live auctions.
                    </p>
                  </div>
                </div>
                <Button asChild size="sm" className="shrink-0 whitespace-nowrap">
                  <Link to={ROUTES.sellerRegister}>Open your shop</Link>
                </Button>
              </div>
            </section>
          )}
          <ReputationCard user={user} />
          <Panel id="personal" title="Personal information" description="Your name and phone number are used for orders and deliveries.">
            <ProfileForm user={user} />
          </Panel>
          <Panel id="password" title="Change password" description="Choose a strong password you do not use anywhere else.">
            <ChangePasswordForm />
          </Panel>
          <Panel id="addresses" title="Delivery addresses" description="Your default address is selected first at checkout.">
            <AddressBook />
          </Panel>
        </div>
      </div>
    </main>
  )
}

function Panel({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 rounded border border-line bg-surface p-4 sm:p-6">
      <h2 id={`${id}-title`} className="m-0 text-lg font-semibold">
        {title}
      </h2>
      <p className="m-0 mt-0.5 mb-4 text-[13px] text-muted">{description}</p>
      {children}
    </section>
  )
}

// BR-02: điểm uy tín quyết định cấp và giới hạn đặt giá
function ReputationCard({ user }: { user: User }) {
  const trust = TRUST_LEVELS[user.trustLevel] ?? TRUST_LEVELS.STANDARD
  const score = Math.max(0, Math.min(100, user.reputationScore ?? 0))
  const hasScore = typeof user.reputationScore === 'number'
  return (
    <section aria-labelledby="trust-title" className="rounded border border-line bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="trust-title" className="m-0 text-lg font-semibold">
          Reputation &amp; trust level
        </h2>
        <span className={cn('rounded px-2 py-0.5 text-xs font-bold', trust.badgeClass)}>{trust.label}</span>
      </div>
      <p className="m-0 mt-0.5 text-[13px] text-muted">Your trust level decides how much you can bid in live auctions.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
        {hasScore && (
          <p className="m-0 text-4xl font-bold tabular-nums">
            {score}
            <span className="text-base font-normal text-muted"> / 100</span>
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          {hasScore && (
            <div className="h-2 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label="Reputation score">
              <div className="h-full rounded-full bg-brand" style={{ width: `${score}%` }} />
            </div>
          )}
          <p className="m-0 text-[13px] text-muted">
            {!trust.canBid
              ? 'Bidding is not available at this trust level.'
              : trust.maxBidAmount == null
                ? 'You can bid on auctions of any value.'
                : `You can bid on auctions up to ${trust.maxBidAmount.toLocaleString('vi-VN')}₫.`}
          </p>
        </div>
      </div>
      {user.profileCompletionRewarded === false && (
        <div
          role="status"
          className="mt-4 flex flex-col gap-2 rounded border border-brand/40 bg-brand-tint/40 p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <Icon name="verified" className="mt-0.5 shrink-0 text-[20px] text-action" />
            <div>
              <p className="m-0 font-semibold text-ink">
                Complete your name, phone and avatar to earn +{PROFILE_COMPLETION_REWARD_POINTS} reputation
              </p>
              <p className="m-0 mt-0.5 text-xs text-muted">
                {(() => {
                  const missing = [
                    !user.fullName?.trim() && 'full name',
                    !user.phoneNumber?.trim() && 'phone number',
                    !user.avatarUrl?.trim() && 'avatar',
                  ].filter(Boolean)
                  return missing.length > 0
                    ? `Missing: ${missing.join(', ')}.`
                    : 'Save your personal information below to claim your bonus.'
                })()}
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="secondary" className="shrink-0 self-start sm:self-center">
            <a href="#personal">Update profile</a>
          </Button>
        </div>
      )}
    </section>
  )
}
