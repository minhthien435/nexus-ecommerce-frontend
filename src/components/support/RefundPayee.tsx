import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { OrderRefund } from '@/types'
import { formatMoney } from '@/utils/format'
import { hasRefundPayee } from '@/utils/refund'

// Tài khoản Support chuyển tiền hoàn: ngân hàng, số tài khoản, chủ tài khoản, số tiền, nội dung (= mã hoàn tiền để
// đối soát). Nút copy để dán sang app ngân hàng. Người mua chưa nhập thì báo đang chờ.
export default function RefundPayee({ refund, className }: { refund: OrderRefund; className?: string }) {
  const { t } = useTranslation('support')
  const { showToast } = useToast()

  if (!hasRefundPayee(refund)) {
    return (
      <p
        role="note"
        className={cn(
          'm-0 flex items-start gap-2 rounded border border-amber/40 bg-amber/10 p-3 text-xs text-ink',
          className,
        )}
      >
        <Icon name="schedule" className="text-[18px] text-amber-on-white" />
        {t('components.payee.waitingBuyerAccount')}
      </p>
    )
  }

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      showToast({ type: 'success', title: t('components.payee.copiedToast', { label }) })
    } catch {
      showToast({
        type: 'error',
        title: t('components.payee.copyFailedTitle'),
        message: t('components.payee.copyFailedMessage'),
      })
    }
  }

  const rows: { label: string; value: string; display?: string; mono?: boolean }[] = [
    { label: t('components.payee.bank'), value: refund.buyerBankName ?? '' },
    { label: t('components.payee.accountNumber'), value: refund.buyerAccountNumber ?? '', mono: true },
    { label: t('components.payee.accountHolder'), value: refund.buyerAccountHolderName ?? '' },
    {
      label: t('components.payee.amount'),
      value: String(Math.round(refund.amount)),
      display: formatMoney(refund.amount, refund.currency),
    },
    { label: t('components.payee.transferNote'), value: refund.refundCode, mono: true },
  ]

  return (
    <dl className={cn('m-0 grid gap-1.5 rounded border border-line bg-canvas p-3 text-xs', className)}>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-3">
          <dt className="text-muted">{row.label}</dt>
          <dd className="m-0 flex min-w-0 items-center gap-1">
            <span className={cn('truncate font-semibold text-ink tabular-nums', row.mono && 'font-mono')}>
              {row.display ?? row.value}
            </span>
            <button
              type="button"
              onClick={() => void copy(row.label, row.value)}
              aria-label={t('components.payee.copyAria', { label: row.label.toLowerCase() })}
              className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-muted hover:bg-surface hover:text-action"
            >
              <Icon name="content_copy" className="text-[14px]" />
            </button>
          </dd>
        </div>
      ))}
    </dl>
  )
}
