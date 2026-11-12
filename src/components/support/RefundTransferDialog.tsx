import { useState, type FormEvent } from 'react'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { ConfirmRefundBody, OrderRefund } from '@/types'
import { formatMoney } from '@/utils/format'
import { hasRefundPayee } from '@/utils/refund'
import RefundPayee from './RefundPayee'

interface RefundTransferDialogProps {
  refund: OrderRefund | null
  onOpenChange: (open: boolean) => void
  /** Lỗi thì nơi gọi báo (toast), hộp thoại vẫn mở */
  onSubmit: (body: ConfirmRefundBody) => Promise<unknown>
}

// Support đã chuyển khoản trả người mua: nhập mã giao dịch ngân hàng (BE: 1–100 ký tự, không trùng yêu cầu khác)
// và ghi chú (tuỳ chọn, 1–2000 ký tự; để trống thì không gửi). Xong đơn chuyển REFUNDED.
export default function RefundTransferDialog({ refund, onOpenChange, onSubmit }: RefundTransferDialogProps) {
  return (
    <Dialog open={Boolean(refund)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {refund && <TransferForm key={refund.id} refund={refund} onSubmit={onSubmit} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function TransferForm({ refund, onSubmit, onClose }: { refund: OrderRefund; onSubmit: RefundTransferDialogProps['onSubmit']; onClose: () => void }) {
  const [code, setCode] = useState('')
  const [notes, setNotes] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  // Người mua chưa nhập tài khoản thì chưa biết chuyển vào đâu: không cho xác nhận (khung Transfer to đã báo đang chờ)
  const payeeReady = hasRefundPayee(refund)
  const codeText = code.trim()
  const error = !codeText ? 'Enter the bank transaction reference.' : codeText.length > 100 ? 'Up to 100 characters.' : notes.trim().length > 2000 ? 'Notes are up to 2,000 characters.' : null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (!payeeReady || error || busy) return
    setBusy(true)
    try {
      await onSubmit({ bankReferenceCode: codeText, notes: notes.trim() || undefined })
      onClose()
    } catch {
      // Nơi gọi đã báo lỗi; giữ hộp thoại để sửa mã
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Mark refund as transferred</DialogTitle>
        <DialogDescription>
          Confirm only after the bank transfer of <strong className="text-ink">{formatMoney(refund.amount, refund.currency)}</strong> to the buyer has gone
          through. The order then becomes Refunded.
        </DialogDescription>
      </DialogHeader>

      {/* Tài khoản người mua nhập để nhận hoàn tiền (BE 9dfb9e3) */}
      <div className="flex flex-col gap-1.5">
        <p className="m-0 text-xs font-semibold text-ink">Transfer to</p>
        <RefundPayee refund={refund} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="refund-bank-code" className="text-xs font-semibold text-ink">
          Bank transaction reference
        </label>
        <Input
          id="refund-bank-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="e.g. FT26311458201"
          disabled={busy || !payeeReady}
          autoFocus
          aria-invalid={Boolean(touched && error)}
          className="font-mono"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="refund-notes" className="text-xs font-semibold text-ink">
          Notes <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="refund-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={busy || !payeeReady}
          placeholder="e.g. Transferred from the Vietcombank refund account"
          className="w-full rounded border border-input bg-surface p-2.5 font-sans text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:opacity-50"
        />
      </div>

      {payeeReady && touched && error && (
        <p role="alert" className="m-0 flex items-center gap-1 text-xs font-medium text-danger">
          <Icon name="error" className="text-[16px]" />
          {error}
        </p>
      )}

      <DialogFooter className="gap-2">
        <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
          Back
        </Button>
        <Button type="submit" disabled={busy || !payeeReady}>
          <Icon name={busy ? 'progress_activity' : 'check_circle'} className={cn('text-[18px]', busy && 'animate-spin')} />
          {busy ? 'Saving…' : 'Confirm transfer'}
        </Button>
      </DialogFooter>
    </form>
  )
}
