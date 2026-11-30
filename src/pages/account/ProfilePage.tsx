import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import AccountSidebar from '@/components/account/AccountSidebar'
import AddressBook from '@/components/account/AddressBook'
import ChangePasswordForm from '@/components/account/ChangePasswordForm'
import ProfileForm from '@/components/account/ProfileForm'
import ShopReputationCard from '@/components/account/ShopReputationCard'
import Breadcrumb from '@/components/common/Breadcrumb'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { canBidWithScore, MIN_BID_REPUTATION, PROFILE_COMPLETION_REWARD_POINTS, ROLES, TRUST_LEVELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { canOpenShop } from '@/constants/staff'
import { useAuth } from '@/hooks/useAuth'
import { useLanguage } from '@/hooks/useLanguage'
import { cn } from '@/lib/utils'
import type { User } from '@/types'
import { LANGUAGE_OPTIONS } from '@/utils/language'
import { scrollToSection, scrollToTop } from '@/utils/scroll'

// /account/profile (FE-209): hồ sơ, uy tín, đổi mật khẩu, sổ địa chỉ. Stitch: nexus_buyer_profile_account_settings.
// Route nằm trong ProtectedRoute nên luôn có user.
export default function ProfilePage() {
  const { t } = useTranslation('account')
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
      <Breadcrumb
        items={[
          { label: t('nav.home', { ns: 'common' }), to: ROUTES.home },
          { label: t('breadcrumb.myAccount') },
          { label: t('breadcrumb.profile') },
        ]}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <AccountSidebar user={user} />
        <div className="flex min-w-0 flex-col gap-4">
          <header className="rounded border border-line bg-surface p-4 sm:p-6">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">{t('profile.title')}</h1>
            <p className="m-0 mt-1 text-sm text-muted">{t('profile.subtitle')}</p>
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
                      {t('profile.sell.title')}
                    </h2>
                    <p className="m-0 mt-0.5 text-[13px] text-muted">{t('profile.sell.text')}</p>
                  </div>
                </div>
                <Button asChild size="sm" className="shrink-0 whitespace-nowrap">
                  <Link to={ROUTES.sellerRegister}>{t('profile.sell.cta')}</Link>
                </Button>
              </div>
            </section>
          )}
          {/* Điểm uy tín là của người mua (xét quyền đặt giá); tài khoản không còn role BUYER thì không hiện */}
          {user.roles.includes(ROLES.BUYER) && <ReputationCard user={user} />}
          {/* Điểm uy tín của shop (quyết định quyền tạo đấu giá): chỉ tài khoản SELLER */}
          {user.roles.includes(ROLES.SELLER) && <ShopReputationCard />}
          <Panel id="personal" title={t('profile.personal.title')} description={t('profile.personal.description')}>
            <ProfileForm user={user} />
          </Panel>
          <Panel id="password" title={t('profile.password.title')} description={t('profile.password.description')}>
            <ChangePasswordForm />
          </Panel>
          <Panel id="addresses" title={t('profile.addresses.title')} description={t('profile.addresses.description')}>
            <AddressBook />
          </Panel>
          <Panel id="language" title={t('profile.language.title')} description={t('profile.language.description')}>
            <LanguagePicker />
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

// Ngôn ngữ hiển thị (FE-I18N-01): đổi là áp dụng ngay, lưu trên máy và vào tài khoản (PATCH /users/profile)
function LanguagePicker() {
  const { t } = useTranslation()
  const { language, setLanguage } = useLanguage()
  return (
    <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
      <legend className="sr-only">{t('language.label')}</legend>
      {LANGUAGE_OPTIONS.map((option) => (
        <label
          key={option.value}
          lang={option.value}
          className={cn(
            'flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm font-medium transition-colors duration-200',
            option.value === language ? 'border-action bg-brand-tint/40 text-ink' : 'border-line text-muted hover:border-ink/30',
          )}
        >
          <input
            type="radio"
            name="display-language"
            value={option.value}
            checked={option.value === language}
            onChange={() => setLanguage(option.value)}
            className="accent-action"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}

// BR-02: điểm uy tín quyết định cấp và giới hạn đặt giá
function ReputationCard({ user }: { user: User }) {
  const { t } = useTranslation('account')
  const trust = TRUST_LEVELS[user.trustLevel] ?? TRUST_LEVELS.STANDARD
  const score = Math.max(0, Math.min(100, user.reputationScore ?? 0))
  const hasScore = typeof user.reputationScore === 'number'
  return (
    <section aria-labelledby="trust-title" className="rounded border border-line bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="trust-title" className="m-0 text-lg font-semibold">
          {t('reputation.title')}
        </h2>
        <span className={cn('rounded px-2 py-0.5 text-xs font-bold', trust.badgeClass)}>{trust.label}</span>
      </div>
      <p className="m-0 mt-0.5 text-[13px] text-muted">{t('reputation.subtitle')}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
        {hasScore && (
          <p className="m-0 text-4xl font-bold tabular-nums">
            {score}
            <span className="text-base font-normal text-muted"> / 100</span>
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          {hasScore && (
            <div className="h-2 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label={t('reputation.score')}>
              <div className="h-full rounded-full bg-brand" style={{ width: `${score}%` }} />
            </div>
          )}
          <p className="m-0 text-[13px] text-muted">
            {canBidWithScore(user.reputationScore) ? t('reputation.anyValue') : t('reputation.cannotBid', { min: MIN_BID_REPUTATION })}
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
              <p className="m-0 font-semibold text-ink">{t('reputation.bonusTitle', { points: PROFILE_COMPLETION_REWARD_POINTS })}</p>
              <p className="m-0 mt-0.5 text-xs text-muted">
                {(() => {
                  const missing = [
                    !user.fullName?.trim() && t('reputation.fullName'),
                    !user.phoneNumber?.trim() && t('reputation.phone'),
                    !user.avatarUrl?.trim() && t('reputation.avatar'),
                  ].filter(Boolean)
                  return missing.length > 0 ? t('reputation.missing', { fields: missing.join(', ') }) : t('reputation.claimBonus')
                })()}
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="secondary" className="shrink-0 self-start sm:self-center">
            <a href="#personal">{t('reputation.updateProfile')}</a>
          </Button>
        </div>
      )}
    </section>
  )
}
