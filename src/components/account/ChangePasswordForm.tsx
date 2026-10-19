import { Form, Formik, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { toApiError, usersApi } from '@/api'
import FormField from '@/components/common/FormField'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import { PATTERNS } from '@/utils/validators'

interface PasswordValues {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

const EMPTY: PasswordValues = { currentPassword: '', newPassword: '', confirmPassword: '' }

// BR-01 §1.1 (giống PATTERNS.password và password-policy của BE)
const RULES: { label: string; test: (pw: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (pw) => pw.length >= 8 },
  { label: 'An uppercase letter (A-Z)', test: (pw) => /[A-Z]/.test(pw) },
  { label: 'A lowercase letter (a-z)', test: (pw) => /[a-z]/.test(pw) },
  { label: 'A number (0-9)', test: (pw) => /\d/.test(pw) },
  { label: 'A special character (!@#$%^&*)', test: (pw) => /[!@#$%^&*]/.test(pw) },
]

const schema = Yup.object({
  currentPassword: Yup.string().required('Please enter your current password'),
  newPassword: Yup.string()
    .required('Please enter a new password')
    .matches(PATTERNS.password, 'The new password does not meet all the rules below')
    .notOneOf([Yup.ref('currentPassword')], 'New password must be different from the current one'),
  confirmPassword: Yup.string()
    .required('Please confirm the new password')
    .oneOf([Yup.ref('newPassword')], 'Passwords do not match'),
})

// Đổi mật khẩu (POST /users/change-password)
export default function ChangePasswordForm() {
  const { showToast } = useToast()

  const submit = async (values: PasswordValues, { setErrors, resetForm }: FormikHelpers<PasswordValues>) => {
    try {
      await usersApi.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword })
      resetForm({ values: EMPTY })
      showToast({ type: 'success', title: 'Password changed', message: 'Use your new password next time you log in.' })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      // BE trả 400 không kèm field khi mật khẩu hiện tại sai: gắn lỗi vào đúng ô
      else if (error.statusCode === 400) setErrors({ currentPassword: error.message })
      else showToast({ type: 'error', title: 'Could not change your password', message: error.message })
    }
  }

  return (
    <Formik initialValues={EMPTY} validationSchema={schema} onSubmit={submit}>
      {({ isSubmitting, values }) => (
        <Form className="flex flex-col gap-4" noValidate>
          <div className="grid gap-4 md:grid-cols-3">
            <FormField name="currentPassword" label="Current password" type="password" autoComplete="current-password" required />
            <FormField name="newPassword" label="New password" type="password" autoComplete="new-password" required />
            <FormField name="confirmPassword" label="Confirm new password" type="password" autoComplete="new-password" required />
          </div>
          <ul className="m-0 grid list-none gap-1 p-0 text-xs sm:grid-cols-2 md:grid-cols-3" aria-label="Password rules">
            {RULES.map((rule) => {
              const ok = rule.test(values.newPassword)
              return (
                <li key={rule.label} className={cn('flex items-center gap-1.5', ok ? 'text-success' : 'text-muted')}>
                  <Icon name={ok ? 'check_circle' : 'radio_button_unchecked'} className="text-[16px]" />
                  {rule.label}
                </li>
              )
            })}
          </ul>
          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting}>
              <Icon name="lock" className="text-[18px]" />
              {isSubmitting ? 'Updating…' : 'Update password'}
            </Button>
          </div>
        </Form>
      )}
    </Formik>
  )
}
