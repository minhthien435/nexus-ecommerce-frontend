import { useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

interface ReasonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  label: string
  /** Lý do hay dùng: bấm để điền nhanh, vẫn sửa được */
  presets?: string[]
  /** Giới hạn ký tự của BE (huỷ đơn 1000, từ chối hoàn tiền 500, xác nhận đã giao 500) */
  maxLength: number
  /** Số ký tự tối thiểu (xác nhận đã giao: 5) */
  minLength?: number
  confirmLabel: string
  busyLabel: string
  icon: string
  destructive?: boolean
  /** Gửi lý do đã trim. Lỗi thì nơi gọi báo (toast) và hộp thoại vẫn mở để thử lại */
  onSubmit: (reason: string) => Promise<unknown>
}

// Hộp thoại bắt buộc ghi lý do cho thao tác của Support (huỷ đơn, từ chối hoàn tiền). Lý do được lưu vào lịch sử đơn.
export default function ReasonDialog({ open, onOpenChange, ...props }: ReasonDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">{open && <ReasonForm {...props} onClose={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function ReasonForm({
  title,
  description,
  label,
  presets = [],
  maxLength,
  minLength = 1,
  confirmLabel,
  busyLabel,
  icon,
  destructive,
  onSubmit,
  onClose,
}: Omit<ReasonDialogProps, 'open' | 'onOpenChange'> & { onClose: () => void }) {
  const { t } = useTranslation('support')
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const text = reason.trim()
  const error = !text
    ? t('components.reasonDialog.errors.required')
    : text.length < minLength
      ? t('components.reasonDialog.errors.min', { min: minLength })
      : text.length > maxLength
        ? t('components.reasonDialog.errors.max', { max: maxLength.toLocaleString('en-US') })
        : null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (error || busy) return
    setBusy(true)
    try {
      await onSubmit(text)
      onClose()
    } catch {
      // Nơi gọi đã báo lỗi; giữ hộp thoại để thử lại
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </DialogHeader>

      {presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label={t('components.reasonDialog.commonReasonsAria')}>
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setReason(preset)}
              disabled={busy}
              className={cn(
                'cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium',
                reason === preset ? 'border-action bg-action/10 text-action' : 'border-line bg-surface text-ink hover:bg-canvas',
              )}
            >
              {preset}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="support-reason" className="text-xs font-semibold text-ink">
          {label}
        </label>
        <textarea
          id="support-reason"
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onBlur={() => setTouched(true)}
          disabled={busy}
          aria-invalid={Boolean(touched && error)}
          aria-describedby="support-reason-hint"
          autoFocus
          className={cn(
            'w-full rounded border bg-surface p-2.5 font-sans text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:opacity-50',
            touched && error ? 'border-danger' : 'border-input',
          )}
        />
        <div id="support-reason-hint" className="flex justify-between gap-2 text-xs">
          <span className={touched && error ? 'font-medium text-danger' : 'text-muted'}>
            {touched && error ? error : t('components.reasonDialog.savedInHistory')}
          </span>
          <span className={cn('tabular-nums', text.length > maxLength ? 'text-danger' : 'text-muted')}>
            {text.length.toLocaleString('en-US')}/{maxLength.toLocaleString('en-US')}
          </span>
        </div>
      </div>

      <DialogFooter className="gap-2">
        <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
          {t('components.reasonDialog.back')}
        </Button>
        <Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={busy}>
          <Icon name={busy ? 'progress_activity' : icon} className={cn('text-[18px]', busy && 'animate-spin')} />
          {busy ? busyLabel : confirmLabel}
        </Button>
      </DialogFooter>
    </form>
  )
}
