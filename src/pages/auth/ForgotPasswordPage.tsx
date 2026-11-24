import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Formik, Form, Field, ErrorMessage, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { authApi, toApiError } from '@/api'
import { ROUTES } from '@/constants/routes'
import { useLanguage } from '@/hooks/useLanguage'
import { useToast } from '@/hooks/useToast'
import Logo from '@/components/common/Logo'
import { getEmailDomainError, PATTERNS } from '@/utils/validators'
import EmailSuggestions from '@/components/common/EmailSuggestions'
import { Button } from '@/components/ui/button'

type EmailValues = { email: string }
type OtpValues = { otp: string }
type ResetValues = { newPassword: string; confirmPassword: string }

export default function ForgotPasswordPage() {
  const { t } = useTranslation('auth')
  const { language } = useLanguage()
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [alertError, setAlertError] = useState<string | null>(null)

  const navigate = useNavigate()
  const { showToast } = useToast()

  const handleStep1 = async (values: EmailValues, { setSubmitting, setErrors }: FormikHelpers<EmailValues>) => {
    setAlertError(null)
    try {
      const res = await authApi.forgotPassword({ email: values.email.trim() })
      setEmail(res.email)
      setStep(2)
      showToast({
        type: 'success',
        icon: 'mail',
        title: t('forgot.otpSentTitle'),
        message: t('forgot.otpSentMessage'),
      })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || t('errors.genericError'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleStep2 = async (values: OtpValues, { setSubmitting, setErrors }: FormikHelpers<OtpValues>) => {
    setAlertError(null)
    try {
      const res = await authApi.verifyResetOtp({ email, otp: values.otp.trim() })
      setResetToken(res.resetToken)
      setStep(3)
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || t('errors.invalidOtp'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleStep3 = async (values: ResetValues, { setSubmitting, setErrors }: FormikHelpers<ResetValues>) => {
    setAlertError(null)
    try {
      await authApi.resetPassword({
        resetToken,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      })
      showToast({
        type: 'success',
        title: t('forgot.resetSuccessTitle'),
        message: t('forgot.resetSuccessMessage'),
      })
      navigate(ROUTES.login)
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || t('errors.genericError'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const renderAlert = () => {
    if (!alertError) return null
    return (
      <div className="flex items-start justify-between gap-3 p-3.5 mb-5 rounded bg-red-50 border border-red-200 text-red-700 text-sm" role="alert">
        <div><p className="m-0">{alertError}</p></div>
        <button
          type="button"
          className="text-lg leading-none text-red-700 hover:text-red-900 cursor-pointer"
          onClick={() => setAlertError(null)}
          aria-label={t('common.dismissError')}
        >
          ×
        </button>
      </div>
    )
  }

  return (
    <div className="flex w-full max-w-[960px] mx-auto overflow-hidden border border-border rounded bg-surface shadow-xs">
      {/* Left 50%: Form */}
      <section className="flex flex-1 items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-[400px]">
          {step === 1 && (
            <>
              <h1 className="text-2xl font-bold text-text mb-2">{t('forgot.pageTitle')}</h1>
              <p className="text-sm text-text-secondary mb-6">
                {t('forgot.pageSubtitle')}
              </p>
              {renderAlert()}
              <Formik
                initialValues={{ email: '' }}
                validationSchema={Yup.object({
                  email: Yup.string()
                    .trim()
                    .email(t('validation.emailInvalid'))
                    .test('valid-email-domain', function (val) {
                      const err = getEmailDomainError(val, language)
                      if (err) return this.createError({ message: err })
                      return true
                    })
                    .required(t('validation.emailAddressRequired')),
                })}
                onSubmit={handleStep1}
              >
                {({ isSubmitting, touched, errors, values, setFieldValue }) => (
                  <Form className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="email" className="text-sm font-semibold text-text">{t('forgot.emailLabel')}</label>
                      <Field
                        type="email"
                        id="email"
                        name="email"
                        list="forgot-email-suggestions"
                        className={`w-full h-10 px-3 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                          touched.email && errors.email ? 'border-danger' : 'border-border'
                        }`}
                        placeholder={t('forgot.emailPlaceholder')}
                        autoComplete="email"
                      />
                      <EmailSuggestions
                        value={values.email}
                        onChange={(val) => setFieldValue('email', val)}
                        datalistId="forgot-email-suggestions"
                        lang={language}
                      />
                      <ErrorMessage name="email" component="div" className="text-xs text-danger font-medium" />
                    </div>
                    <Button className="w-full mt-2" type="submit" disabled={isSubmitting}>
                      {isSubmitting ? t('forgot.sending') : t('forgot.sendOtp')}
                    </Button>
                  </Form>
                )}
              </Formik>
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="text-2xl font-bold text-text mb-2">{t('forgot.verifyTitle')}</h1>
              <p className="text-sm text-text-secondary mb-6">
                {t('forgot.verifySubtitle')} <strong>{email}</strong>
              </p>
              {renderAlert()}
              <Formik
                initialValues={{ otp: '' }}
                validationSchema={Yup.object({
                  otp: Yup.string()
                    .trim()
                    .matches(PATTERNS.otp, t('validation.otpDigits'))
                    .required(t('validation.otpRequired')),
                })}
                onSubmit={handleStep2}
              >
                {({ isSubmitting, touched, errors }) => (
                  <Form className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="otp" className="text-sm font-semibold text-text">{t('forgot.otpLabel')}</label>
                      <Field
                        type="text"
                        id="otp"
                        name="otp"
                        className={`w-full h-10 px-3 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                          touched.otp && errors.otp ? 'border-danger' : 'border-border'
                        }`}
                        placeholder={t('forgot.otpPlaceholder')}
                      />
                      <ErrorMessage name="otp" component="div" className="text-xs text-danger font-medium" />
                    </div>
                    <Button className="w-full mt-2" type="submit" disabled={isSubmitting}>
                      {isSubmitting ? t('forgot.verifying') : t('forgot.verifyBtn')}
                    </Button>
                  </Form>
                )}
              </Formik>
            </>
          )}

          {step === 3 && (
            <>
              <h1 className="text-2xl font-bold text-text mb-2">{t('forgot.resetTitle')}</h1>
              <p className="text-sm text-text-secondary mb-6">
                {t('forgot.resetSubtitle')}
              </p>
              {renderAlert()}
              <Formik
                initialValues={{ newPassword: '', confirmPassword: '' }}
                validationSchema={Yup.object({
                  newPassword: Yup.string()
                    // BR-01: cùng quy tắc mật khẩu với đăng ký và Backend
                    .matches(PATTERNS.password, t('validation.passwordStrongLong'))
                    .required(t('validation.newPasswordRequired')),
                  confirmPassword: Yup.string()
                    .oneOf([Yup.ref('newPassword')], t('validation.passwordsMismatch'))
                    .required(t('validation.confirmNewPasswordRequired')),
                })}
                onSubmit={handleStep3}
              >
                {({ isSubmitting, touched, errors }) => (
                  <Form className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="newPassword" className="text-sm font-semibold text-text">{t('forgot.newPasswordLabel')}</label>
                      </div>
                      <div className="relative">
                        <Field
                          type={showPassword ? 'text' : 'password'}
                          id="newPassword"
                          name="newPassword"
                          className={`w-full h-10 pl-3 pr-10 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                            touched.newPassword && errors.newPassword ? 'border-danger' : 'border-border'
                          }`}
                          placeholder={t('forgot.newPasswordPlaceholder')}
                        />
                        <button
                          type="button"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-text-secondary hover:text-text cursor-pointer"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? t('common.hide') : t('common.show')}
                        </button>
                      </div>
                      <ErrorMessage name="newPassword" component="div" className="text-xs text-danger font-medium" />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="confirmPassword" className="text-sm font-semibold text-text">{t('forgot.confirmNewPasswordLabel')}</label>
                      </div>
                      <div className="relative">
                        <Field
                          type={showPassword ? 'text' : 'password'}
                          id="confirmPassword"
                          name="confirmPassword"
                          className={`w-full h-10 pl-3 pr-10 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                            touched.confirmPassword && errors.confirmPassword ? 'border-danger' : 'border-border'
                          }`}
                          placeholder={t('forgot.confirmNewPasswordPlaceholder')}
                        />
                      </div>
                      <ErrorMessage name="confirmPassword" component="div" className="text-xs text-danger font-medium" />
                    </div>

                    <Button className="w-full mt-2" type="submit" disabled={isSubmitting}>
                      {isSubmitting ? t('forgot.updating') : t('forgot.resetBtn')}
                    </Button>
                  </Form>
                )}
              </Formik>
            </>
          )}

          <div className="mt-6 pt-5 border-t border-border text-center text-sm text-text-secondary">
            <p className="m-0">
              {t('forgot.remembered')}{' '}
              <Link to={ROUTES.login} className="text-action font-semibold hover:underline">
                {t('forgot.logIn')}
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Right 50%: Brand Panel */}
      <section className="hidden md:flex flex-1 flex-col items-center justify-center p-8 bg-brand text-white">
        <div className="flex flex-col items-center gap-6 animate-float">
          <Logo size={160} className="text-white flex-col gap-6" />
        </div>
      </section>
    </div>
  )
}
