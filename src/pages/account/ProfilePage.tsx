import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import AddressBook from '@/components/account/AddressBook'
import ChangePasswordForm from '@/components/account/ChangePasswordForm'
import ProfileForm from '@/components/account/ProfileForm'
import Breadcrumb from '@/components/common/Breadcrumb'
import Icon from '@/components/common/Icon'
import { TRUST_LEVELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import type { User } from '@/types'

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

const scrollBehavior = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

function scrollToSection(hash: string) {
  document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
}

const scrollToTop = () => window.scrollTo({ top: 0, behavior: scrollBehavior() })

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

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .slice(-2)
    .join('')
    .toUpperCase()

const MENU: { path: string; hash?: string; icon: string; label: string }[] = [
  { path: ROUTES.account.profile, icon: 'person', label: 'Profile & settings' },
  { path: ROUTES.account.profile, hash: '#addresses', icon: 'location_on', label: 'Delivery addresses' },
  { path: ROUTES.account.orders, icon: 'inventory_2', label: 'My orders' },
  { path: ROUTES.account.notifications, icon: 'notifications_active', label: 'Notifications' },
]

function AccountSidebar({ user }: { user: User }) {
  const { pathname, hash } = useLocation()
  // Mục có #: sáng khi đúng # đó; mục không có #: sáng khi cùng trang và không đứng ở mục # nào trong menu
  const menuHashes = MENU.filter((m) => m.path === pathname && m.hash).map((m) => m.hash)
  const isActive = (item: (typeof MENU)[number]) =>
    item.path === pathname && (item.hash ? hash === item.hash : !menuHashes.includes(hash))
  return (
    <aside className="flex flex-col gap-3 lg:sticky lg:top-24">
      <div className="flex items-center gap-3 rounded border border-line bg-surface p-4">
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" className="size-14 shrink-0 rounded-full border border-line object-cover" />
        ) : (
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-tint text-lg font-bold text-action" aria-hidden="true">
            {initialsOf(user.fullName) || <Icon name="person" />}
          </span>
        )}
        <div className="min-w-0">
          <p className="m-0 truncate font-semibold">{user.fullName}</p>
          <p className="m-0 truncate text-xs text-muted">{user.email}</p>
        </div>
      </div>
      <nav aria-label="My account" className="overflow-hidden rounded border border-line bg-surface">
        <ul className="m-0 list-none p-0">
          {MENU.map((item) => {
            const active = isActive(item)
            return (
              <li key={item.path + (item.hash ?? '')} className="border-b border-line last:border-b-0">
                <Link
                  to={item.path + (item.hash ?? '')}
                  aria-current={active ? 'page' : undefined}
                  // Bấm lại đúng mục đang đứng thì URL không đổi (không có gì để effect chạy): cuộn tại đây
                  onClick={() => {
                    if (!active) return
                    if (item.hash) scrollToSection(item.hash)
                    else scrollToTop()
                  }}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-canvas',
                    active && 'border-l-[3px] border-action bg-brand-tint pl-[13px] font-semibold text-action',
                  )}
                >
                  <Icon name={item.icon} className="text-[20px]" />
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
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
    </section>
  )
}
