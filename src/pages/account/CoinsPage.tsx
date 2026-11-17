import { Link, useSearchParams } from 'react-router'
import { coinApi } from '@/api'
import AccountSidebar from '@/components/account/AccountSidebar'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import type { CoinTransaction, CoinWallet } from '@/types'
import {
  coinSourceLabel,
  coinTotalPages,
  coinTransactionOrderPath,
  formatCoinDelta,
  formatCoins,
  lockedCoins,
} from '@/utils/coin'
import { formatDateTime, formatVND } from '@/utils/format'

const LIMIT = 20

// /account/coins (FE-COIN-01a): số dư Coin, Coin chào mừng còn khóa, luật dùng Coin và lịch sử biến động.
// Trang lịch sử nằm trên URL (?page=2) nên F5 / Back giữ nguyên.
export default function CoinsPage() {
  const { user } = useAuth()
  if (!user) return null

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb items={[{ label: 'Home', to: ROUTES.home }, { label: 'My account', to: ROUTES.account.profile }, { label: 'Nexus Coins' }]} />
      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <AccountSidebar user={user} />
        <div className="flex min-w-0 flex-col gap-4">
          <header className="rounded border border-line bg-surface p-4 sm:p-6">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">Nexus Coins</h1>
            <p className="m-0 mt-1 text-sm text-muted">Earn coins when you pay for orders and use them to pay less next time.</p>
          </header>
          <WalletSummary />
          <CoinHistory />
        </div>
      </div>
    </main>
  )
}

function WalletSummary() {
  const wallet = useAsync(() => coinApi.getWallet(), [])

  if (wallet.error) return <SectionError error={wallet.error} onRetry={wallet.reload} />
  if (!wallet.data) {
    return (
      <section aria-label="Coin balance" aria-busy="true" className="grid gap-3 rounded border border-line bg-surface p-4 sm:p-6">
        <div className="skeleton h-4 w-32" />
        <div className="skeleton h-9 w-48" />
        <div className="skeleton h-4 w-64" />
      </section>
    )
  }
  return <WalletCard wallet={wallet.data} />
}

function WalletCard({ wallet }: { wallet: CoinWallet }) {
  const locked = lockedCoins(wallet)
  return (
    <section aria-label="Coin balance" className="grid gap-4 rounded border border-line bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:p-6">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-semibold tracking-wide text-muted uppercase">Available to use</span>
        <span className="flex items-center gap-2 text-3xl font-bold tabular-nums text-ink">
          <Icon name="toll" className="text-[30px] text-action" />
          {formatCoins(wallet.availableBalance)}
        </span>
        <span className="text-sm text-muted">
          Worth {formatVND(wallet.availableBalance * wallet.vndPerCoin)} · Total balance {formatCoins(wallet.balance)} coins
        </span>
        {locked > 0 && (
          <p className="m-0 mt-2 flex items-start gap-2 rounded border border-amber-200 bg-amber-50 p-2.5 text-[13px] text-amber-on-white">
            <Icon name="lock" className="mt-px shrink-0 text-[16px]" />
            <span>
              {formatCoins(locked)} welcome coins unlock after your first paid order.
            </span>
          </p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-2 border-line sm:border-l sm:pl-4">
        <span className="text-xs font-semibold tracking-wide text-muted uppercase">How coins work</span>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
          <li className="flex gap-2">
            <Icon name="toll" className="mt-0.5 shrink-0 text-[16px] text-muted" />1 coin = {formatVND(wallet.vndPerCoin)}
          </li>
          <li className="flex gap-2">
            <Icon name="sell" className="mt-0.5 shrink-0 text-[16px] text-muted" />
            Pay up to {wallet.maxDiscountPercent}% of an order&apos;s item total with coins
          </li>
          <li className="flex gap-2">
            <Icon name="payments" className="mt-0.5 shrink-0 text-[16px] text-muted" />
            At least {formatVND(wallet.minCashPayableVnd)} of each order is paid through PayOS
          </li>
          <li className="flex gap-2">
            <Icon name="autorenew" className="mt-0.5 shrink-0 text-[16px] text-muted" />
            Coins come back if an unpaid order is cancelled
          </li>
        </ul>
      </div>
    </section>
  )
}

function CoinHistory() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const list = useAsync(() => coinApi.getTransactions({ page, limit: LIMIT }), [page])

  const goTo = (next: number) =>
    setParams((current) => {
      const p = new URLSearchParams(current)
      if (next > 1) p.set('page', String(next))
      else p.delete('page')
      return p
    })

  const data = list.data
  const totalPages = data ? coinTotalPages(data.total, data.limit) : 0

  return (
    <section aria-labelledby="coin-history" className="flex flex-col gap-3 rounded border border-line bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="coin-history" className="m-0 text-base font-semibold">
          Coin history
        </h2>
        {data && data.total > 0 && (
          <span className="text-xs text-muted">
            {data.total.toLocaleString('en-US')} {data.total === 1 ? 'entry' : 'entries'}
          </span>
        )}
      </div>

      {list.error ? (
        <SectionError error={list.error} onRetry={list.reload} />
      ) : !data ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton h-12 w-full" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState icon="toll" title="No coin activity yet" description="Coins you earn or use will show up here." />
      ) : (
        <ul className={cn('m-0 flex list-none flex-col p-0', list.loading && 'opacity-60')}>
          {data.items.map((tx) => (
            <CoinRow key={tx.id} tx={tx} />
          ))}
        </ul>
      )}

      {data && <Pagination meta={{ page: data.page, totalPages, hasNextPage: data.page < totalPages }} onPageChange={goTo} className="mt-1" />}
    </section>
  )
}

function CoinRow({ tx }: { tx: CoinTransaction }) {
  const orderPath = coinTransactionOrderPath(tx)
  const earned = tx.amountDelta > 0
  return (
    <li className="flex items-start gap-3 border-b border-line py-3 last:border-b-0">
      <span
        className={cn(
          'mt-0.5 grid size-9 shrink-0 place-items-center rounded-full',
          earned ? 'bg-success/10 text-success' : 'bg-canvas text-muted',
        )}
        aria-hidden="true"
      >
        <Icon name={earned ? 'add' : 'remove'} className="text-[18px]" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium text-ink">{coinSourceLabel(tx.sourceType)}</span>
        <span className="flex flex-wrap gap-x-2 text-xs text-muted">
          <time dateTime={tx.createdAt}>{formatDateTime(tx.createdAt)}</time>
          {orderPath && (
            <Link to={orderPath} className="font-medium text-action hover:underline">
              View order
            </Link>
          )}
        </span>
        {tx.description && <span className="text-xs text-muted">{tx.description}</span>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
        <span className={cn('text-sm font-semibold tabular-nums', earned ? 'text-success' : 'text-ink')}>{formatCoinDelta(tx.amountDelta)}</span>
        <span className="text-xs text-muted tabular-nums">Balance {formatCoins(tx.balanceAfter)}</span>
      </div>
    </li>
  )
}
