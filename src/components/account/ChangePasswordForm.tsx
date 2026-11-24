import { useTranslation } from 'react-i18next'
import { Form, Formik, type FormikHelpers } from 'formik'
import type { TFunction } from 'i18next'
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
type RuleKey = 'ruleLength' | 'ruleUpper' | 'ruleLower' | 'ruleNumber' | 'ruleSpecial'
const RULES: { label: RuleKey; test: (pw: string) => boolean }[] = [
  { label: 'ruleLength', test: (pw) => pw.length >= 8 },
  { label: 'ruleUpper', test: (pw) => /[A-Z]/.test(pw) },
  { label: 'ruleLower', test: (pw) => /[a-z]/.test(pw) },
  { label: 'ruleNumber', test: (pw) => /\d/.test(pw) },
  { label: 'ruleSpecial', test: (pw) => /[!@#$%^&*]/.test(pw) },
]

const schemaFor = (t: TFunction<'account'>) =>
  Yup.object({
  currentPassword: Yup.string().required(t('passwordForm.currentRequired')),
  newPassword: Yup.string()
    .required(t('passwordForm.newRequired'))
    .matches(PATTERNS.password, t('passwordForm.newRules'))
    .notOneOf([Yup.ref('currentPassword')], t('passwordForm.newSame')),
  confirmPassword: Yup.string()
    .required(t('passwordForm.confirmRequired'))
    .oneOf([Yup.ref('newPassword')], t('passwordForm.mismatch')),
})

// Đổi mật khẩu (POST /users/change-password)
export default function ChangePasswordForm() {
  const { t } = useTranslation('account')
  const { showToast } = useToast()

  const submit = async (values: PasswordValues, { setErrors, resetForm }: FormikHelpers<PasswordValues>) => {
    try {
      await usersApi.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword })
      resetForm({ values: EMPTY })
      showToast({ type: 'success', title: t('passwordForm.changed'), message: t('passwordForm.changedText') })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      // BE trả 400 không kèm field khi mật khẩu hiện tại sai: gắn lỗi vào đúng ô
      else if (error.statusCode === 400) setErrors({ currentPassword: error.message })
      else showToast({ type: 'error', title: t('passwordForm.failed'), message: error.message })
    }
  }

  return (
    <Formik initialValues={EMPTY} validationSchema={schemaFor(t)} onSubmit={submit}>
      {({ isSubmitting, values }) => (
        <Form className="flex flex-col gap-4" noValidate>
          <div className="grid gap-4 md:grid-cols-3">
            <FormField name="currentPassword" label={t('passwordForm.current')} type="password" autoComplete="current-password" required />
            <FormField name="newPassword" label={t('passwordForm.new')} type="password" autoComplete="new-password" required />
            <FormField name="confirmPassword" label={t('passwordForm.confirm')} type="password" autoComplete="new-password" required />
          </div>
          <ul className="m-0 grid list-none gap-1 p-0 text-xs sm:grid-cols-2 md:grid-cols-3" aria-label={t('passwordForm.rulesLabel')}>
            {RULES.map((rule) => {
              const ok = rule.test(values.newPassword)
              return (
                <li key={rule.label} className={cn('flex items-center gap-1.5', ok ? 'text-success' : 'text-muted')}>
                  <Icon name={ok ? 'check_circle' : 'radio_button_unchecked'} className="text-[16px]" />
                  {t(`passwordForm.${rule.label}`)}
                </li>
              )
            })}
          </ul>
          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting}>
              <Icon name="lock" className="text-[18px]" />
              {isSubmitting ? t('passwordForm.submitting') : t('passwordForm.submit')}
            </Button>
          </div>
        </Form>
      )}
    </Formik>
  )
}
