import * as Yup from 'yup'

const WHOLE = /^\d+$/
const DECIMAL = /^\d+(\.\d{1,2})?$/

interface NumberFieldOptions {
  /** Cho phép tối đa 2 số lẻ (giá, kích thước); bỏ trống = chỉ số nguyên */
  decimals?: boolean
  /** Đơn vị ghép sau số trong câu báo lỗi, ví dụ '₫', ' g' */
  unit?: string
  /** Câu báo lỗi đã dịch (nếu có) */
  messages?: {
    number?: string
    digits?: string
    max?: string
  }
}

/**
 * Ô nhập số của form (Formik giữ chuỗi): chỉ chữ số, có trần.
 * Kiểm tra trên chuỗi gốc vì Yup.number tự bỏ khoảng trắng ("1 000" vẫn qua) trong khi Number("1 000") = NaN.
 */
export function numberField(label: string, max: number, { decimals = false, unit = '', messages }: NumberFieldOptions = {}) {
  return Yup.number()
    .transform((value, raw) => (raw === '' ? undefined : value))
    .typeError(messages?.number ?? `${label} must be a number`)
    .test(
      'digits',
      messages?.digits ?? (decimals ? `${label} can only contain digits and up to 2 decimals` : `${label} can only contain digits`),
      function () {
        const raw: unknown = this.originalValue
        return raw == null || raw === '' || (decimals ? DECIMAL : WHOLE).test(String(raw).trim())
      },
    )
    .max(max, messages?.max ?? `${label} cannot be more than ${max.toLocaleString('en-US')}${unit}`)
}
