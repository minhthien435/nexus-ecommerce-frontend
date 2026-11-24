import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import Logo from '@/components/common/Logo'
import { ROUTES } from '@/constants/routes'
import type { Resources } from '@/locales/en'

const CURRENT_YEAR = new Date().getFullYear()

type FooterKey = keyof Resources['layout']['footer']

// Các trang hỗ trợ / chính sách chưa làm, router đang trỏ chúng về trang Coming soon
const LINK_GROUPS: { title: FooterKey; links: [FooterKey, string][] }[] = [
  {
    title: 'customerCare',
    links: [
      ['helpSupport', ROUTES.help],
      ['buyerProtection', ROUTES.help],
      ['returnPolicy', ROUTES.help],
      ['auctionRules', ROUTES.help],
      ['trackOrder', ROUTES.account.orders],
    ],
  },
  {
    title: 'sellerHub',
    links: [
      ['sellOnNexus', ROUTES.seller],
      ['verifiedBadge', ROUTES.help],
      ['hostAuction', ROUTES.seller],
      ['sellerPolicies', ROUTES.help],
    ],
  },
]
const PAYMENTS = ['VNPay', 'MoMo', 'VietQR', 'Visa / Mastercard', 'COD']
const CARRIERS = ['GHN Express', 'GHTK']

const HEADING = 'mb-3 text-sm font-semibold text-ink'
const LINK = 'transition-colors duration-200 hover:text-action'

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
      {items.map((name) => (
        <li key={name} className="rounded border border-line px-2 py-[3px] text-xs font-medium text-ink">
          {name}
        </li>
      ))}
    </ul>
  )
}

export default function Footer() {
  const { t } = useTranslation('layout')
  const contacts = [
    ['call', t('footer.hotline')],
    ['mail', 'support@nexus.vn'],
    ['location_on', t('footer.address')],
  ]

  return (
    <footer className="mt-12 border-t border-line bg-surface text-[13px] text-muted">
      <div className="page-container grid grid-cols-1 gap-6 pt-10 pb-8 xs:grid-cols-2 xs:gap-8 md:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
        <div className="xs:col-span-full md:col-span-1">
          <Logo size={28} />
          <p className="my-3 max-w-[360px]">{t('footer.tagline')}</p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {contacts.map(([icon, text]) => (
              <li key={icon} className="flex items-start gap-1.5">
                <Icon name={icon} className="text-[18px] text-action" />
                {text}
              </li>
            ))}
          </ul>
        </div>

        {LINK_GROUPS.map((group) => (
          <nav key={group.title} aria-label={t(`footer.${group.title}`)}>
            <h3 className={`mt-0 ${HEADING}`}>{t(`footer.${group.title}`)}</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {group.links.map(([label, to]) => (
                <li key={label}>
                  <Link to={to} className={LINK}>
                    {t(`footer.${label}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <h3 className={`mt-0 ${HEADING}`}>{t('footer.paymentSecurity')}</h3>
          <Chips items={PAYMENTS} />
          <h3 className={`mt-5 ${HEADING}`}>{t('footer.logistics')}</h3>
          <Chips items={CARRIERS} />
        </div>
      </div>

      <div className="border-t border-line">
        <div className="page-container flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
          <p className="m-0">{t('footer.copyright', { year: CURRENT_YEAR })}</p>
          <nav aria-label={t('footer.legal')} className="flex gap-4">
            <Link to={ROUTES.about} className={LINK}>
              {t('footer.aboutUs')}
            </Link>
            <Link to={ROUTES.terms} className={LINK}>
              {t('footer.terms')}
            </Link>
            <Link to={ROUTES.privacy} className={LINK}>
              {t('footer.privacy')}
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  )
}
