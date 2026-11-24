import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  confirmLabel?: string
  /** Nút xác nhận màu đỏ (xoá, khoá tài khoản...) */
  destructive?: boolean
  /** Trả về promise: nút xác nhận hiện "đang xử lý" tới khi xong. Xong thì tự đóng; lỗi thì giữ hộp thoại mở */
  onConfirm: () => Promise<unknown> | void
}

// Hỏi xác nhận trước thao tác khó hoàn tác:
//   <ConfirmDialog open={open} onOpenChange={setOpen} title="Delete address?" destructive onConfirm={remove} />
export default function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  onConfirm,
}: ConfirmDialogProps) {
  const { t } = useTranslation('orders')
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch {
      // Nơi gọi đã báo lỗi (toast); giữ hộp thoại để người dùng thử lại hoặc huỷ
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" disabled={busy} onClick={() => onOpenChange(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button variant={destructive ? 'destructive' : 'default'} disabled={busy} onClick={confirm}>
            {busy ? t('confirmDialog.pleaseWait') : (confirmLabel ?? t('confirmDialog.confirm'))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
