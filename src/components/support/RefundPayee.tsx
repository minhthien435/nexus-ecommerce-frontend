import Icon from '@/components/common/Icon'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { OrderRefund } from '@/types'
import { formatMoney } from '@/utils/format'

/** Người mua đã nhập tài khoản nhận hoàn tiền chưa (PATCH /commerce/orders/:id/refund-account, BE 9dfb9e3) */
const hasRefundPayee = (refund: OrderRefund) =>
  Boolean(refund.buyerBankName && refund.buyerAccountNumber && refund.buyerAccountHolderName)

// Tài khoản Support chuyển tiền hoàn: ngân hàng, số tài khoản, chủ tài khoản, số tiền, nội dung (= mã hoàn tiền để
// đối soát). Nút copy để dán sang app ngân hàng. Người mua chưa nhập thì báo đang chờ.
export default function RefundPayee({ refund, className }: { refund: OrderRefund; className?: string }) {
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
        Waiting for the buyer to add their bank account. Transfer only after the account appears here.
      </p>
    )
  }

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      showToast({ type: 'success', title: `${label} copied` })
    } catch {
      showToast({ type: 'error', title: 'Could not copy', message: 'Select the text and copy it by hand.' })
    }
  }

  const rows: { label: string; value: string; display?: string; mono?: boolean }[] = [
    { label: 'Bank', value: refund.buyerBankName ?? '' },
    { label: 'Account number', value: refund.buyerAccountNumber ?? '', mono: true },
    { label: 'Account holder', value: refund.buyerAccountHolderName ?? '' },
    {
      label: 'Amount',
      value: String(Math.round(refund.amount)),
      display: formatMoney(refund.amount, refund.currency),
    },
    { label: 'Transfer note', value: refund.refundCode, mono: true },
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
              aria-label={`Copy ${row.label.toLowerCase()}`}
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
