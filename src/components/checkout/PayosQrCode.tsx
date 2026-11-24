import QRCode from 'qrcode'
import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import { useAsync } from '@/hooks/useAsync'

interface PayosQrCodeProps {
  /** Chuỗi VietQR BE trả trong `qrCode` của payos/create-link (không phải ảnh) */
  value: string
  /** Mô tả ảnh cho trình đọc màn hình, ví dụ "VietQR code to pay 450.000₫" */
  label: string
}

const SIZE = 220

// Vẽ chuỗi VietQR thành ảnh mã QR ngay trong trình duyệt (không gửi chuỗi đi đâu). Nền trắng để app ngân hàng quét được
export default function PayosQrCode({ value, label }: PayosQrCodeProps) {
  const { t } = useTranslation('checkout')
  const image = useAsync(() => QRCode.toDataURL(value, { margin: 1, width: SIZE * 2, errorCorrectionLevel: 'M' }), [value])

  return (
    <div className="rounded border border-line bg-white p-2 shadow-2xs">
      {image.data ? (
        <img src={image.data} alt={label} width={SIZE} height={SIZE} className="block size-[220px]" />
      ) : image.error ? (
        <div role="alert" className="flex size-[220px] flex-col items-center justify-center gap-1 text-center text-xs text-muted">
          <Icon name="error" className="text-[24px] text-danger" />
          {t('payment.qrDrawError')}
        </div>
      ) : (
        <div aria-hidden className="size-[220px] animate-pulse rounded bg-canvas" />
      )}
    </div>
  )
}
