import type { ReactNode } from 'react'
import { ErrorMessage, Field, useField } from 'formik'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface FormFieldProps {
  /** Tên field trong Formik, trùng tên field lỗi BE trả về (fieldErrors) */
  name: string
  label: string
  type?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  autoComplete?: string
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'url'
  /** Giá trị nhỏ nhất / lớn nhất (input date, datetime-local, number…) */
  min?: string | number
  max?: string | number
  /** Số ký tự tối đa gõ được (ô số: chặn gõ số quá dài) */
  maxLength?: number
  /** Dòng gợi ý nhỏ dưới ô nhập */
  hint?: ReactNode
  className?: string
}

// Ô nhập dùng trong <Formik>: nhãn + Input (shadcn) + lỗi của field.
//   <FormField name="fullName" label="Full name" required />
export default function FormField({ name, label, hint, required, className, ...inputProps }: FormFieldProps) {
  const [, meta] = useField(name)
  const invalid = Boolean(meta.touched && meta.error)
  const id = `field-${name}`
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      <Field
        as={Input}
        id={id}
        name={name}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-error` : undefined}
        {...inputProps}
      />
      {hint && !invalid && <p className="m-0 text-xs text-muted">{hint}</p>}
      <ErrorMessage name={name}>
        {(message) => (
          <p id={`${id}-error`} className="m-0 text-xs font-medium text-danger">
            {message}
          </p>
        )}
      </ErrorMessage>
    </div>
  )
}
