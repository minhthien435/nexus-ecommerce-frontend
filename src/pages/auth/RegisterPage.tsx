import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Formik, Form, Field, ErrorMessage, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { authApi, toApiError } from '@/api'
import { ROUTES } from '@/constants/routes'
import { useLanguage } from '@/hooks/useLanguage'
import { useToast } from '@/hooks/useToast'
import { getEmailDomainError } from '@/utils/validators'
import Logo from '@/components/common/Logo'
import EmailSuggestions from '@/components/common/EmailSuggestions'
import { Button } from '@/components/ui/button'

interface RegisterValues {
  fullName: string
  email: string
  phoneNumber: string
  password: string
  confirmPassword: string
}

export default function RegisterPage() {
  const { t } = useTranslation('auth')
  const { language } = useLanguage()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [apiError, setApiError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const validationSchema = Yup.object().shape({
    fullName: Yup.string()
      .trim()
      .min(2, t('validation.fullNameRange'))
      .max(100, t('validation.fullNameRange'))
      .required(t('validation.fullNameRequired')),
    email: Yup.string()
      .trim()
      .email(t('validation.emailInvalid'))
      .test('valid-email-domain', function (val) {
        const err = getEmailDomainError(val, language)
        if (err) return this.createError({ message: err })
        return true
      })
      .required(t('validation.enterEmail')),
    phoneNumber: Yup.string()
      .matches(/^(0|\+84)(3|5|7|8|9)\d{8}$/, t('validation.phoneInvalid'))
      .required(t('validation.phoneRequired')),
    password: Yup.string()
      .matches(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{8,}$/,
        t('validation.passwordStrong')
      )
      .required(t('validation.enterPassword')),
    confirmPassword: Yup.string()
      .oneOf([Yup.ref('password')], t('validation.passwordsMismatch'))
      .required(t('validation.confirmPasswordRequired')),
  })

  const initialValues: RegisterValues = {
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
  }

  const handleSubmit = async (values: RegisterValues, { setSubmitting, setErrors }: FormikHelpers<RegisterValues>) => {
    setApiError(null)
    try {
      await authApi.register(values)
      showToast({
        type: 'success',
        title: t('register.toastSuccessTitle'),
        message: t('register.toastSuccessMessage'),
      })
      navigate(ROUTES.login)
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setApiError(error.message || t('errors.registrationError'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex w-full max-w-[960px] mx-auto overflow-hidden border border-border rounded bg-surface shadow-xs">
      {/* Cột trái 50%: Form đăng ký */}
      <section className="flex flex-1 items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-[400px]">
          <h1 className="text-2xl font-bold text-text mb-2">{t('register.pageTitle')}</h1>
          <p className="text-sm text-text-secondary mb-6">{t('register.pageSubtitle')}</p>

          {apiError && (
            <div className="p-3.5 mb-5 rounded bg-red-50 border border-red-200 text-red-700 text-sm" role="alert">
              {apiError}
            </div>
          )}

          <Formik
            initialValues={initialValues}
            validationSchema={validationSchema}
            onSubmit={handleSubmit}
          >
            {({ isSubmitting, values, setFieldValue, touched, errors }) => (
              <Form className="flex flex-col gap-3.5" noValidate>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="fullName" className="text-sm font-semibold text-text">{t('register.fullNameLabel')}</label>
                  <Field
                    type="text"
                    id="fullName"
                    name="fullName"
                    className={`w-full h-10 px-3 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action [&::-ms-reveal]:hidden [&::-ms-clear]:hidden ${
                      touched.fullName && errors.fullName ? 'border-danger' : 'border-border'
                    }`}
                    placeholder={t('register.fullNamePlaceholder')}
                    autoComplete="name"
                  />
                  <ErrorMessage name="fullName" component="div" className="text-xs text-danger font-medium" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email" className="text-sm font-semibold text-text">{t('register.emailLabel')}</label>
                  <Field
                    type="email"
                    id="email"
                    name="email"
                    list="register-email-suggestions"
                    className={`w-full h-10 px-3 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action [&::-ms-reveal]:hidden [&::-ms-clear]:hidden ${
                      touched.email && errors.email ? 'border-danger' : 'border-border'
                    }`}
                    placeholder={t('register.emailPlaceholder')}
                    autoComplete="email"
                  />
                  <EmailSuggestions
                    value={values.email}
                    onChange={(val) => setFieldValue('email', val)}
                    datalistId="register-email-suggestions"
                    lang={language}
                  />
                  <ErrorMessage name="email" component="div" className="text-xs text-danger font-medium" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="phoneNumber" className="text-sm font-semibold text-text">{t('register.phoneLabel')}</label>
                  <Field
                    type="tel"
                    id="phoneNumber"
                    name="phoneNumber"
                    className={`w-full h-10 px-3 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action [&::-ms-reveal]:hidden [&::-ms-clear]:hidden ${
                      touched.phoneNumber && errors.phoneNumber ? 'border-danger' : 'border-border'
                    }`}
                    placeholder={t('register.phonePlaceholder')}
                    autoComplete="tel"
                  />
                  <ErrorMessage name="phoneNumber" component="div" className="text-xs text-danger font-medium" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="password" className="text-sm font-semibold text-text">{t('register.passwordLabel')}</label>
                  <div className="relative">
                    <Field
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      name="password"
                      className={`w-full h-10 pl-3 pr-10 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action [&::-ms-reveal]:hidden [&::-ms-clear]:hidden ${
                        touched.password && errors.password ? 'border-danger' : 'border-border'
                      }`}
                      placeholder={t('register.passwordPlaceholder')}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text cursor-pointer"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? t('common.hidePassword') : t('common.showPassword')}
                    >
                      {showPassword ? (
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                  <ErrorMessage name="password" component="div" className="text-xs text-danger font-medium" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="confirmPassword" className="text-sm font-semibold text-text">{t('register.confirmPasswordLabel')}</label>
                  <div className="relative">
                    <Field
                      type={showConfirmPassword ? 'text' : 'password'}
                      id="confirmPassword"
                      name="confirmPassword"
                      className={`w-full h-10 pl-3 pr-10 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action [&::-ms-reveal]:hidden [&::-ms-clear]:hidden ${
                        touched.confirmPassword && errors.confirmPassword ? 'border-danger' : 'border-border'
                      }`}
                      placeholder={t('register.confirmPasswordPlaceholder')}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text cursor-pointer"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? t('common.hidePassword') : t('common.showPassword')}
                    >
                      {showConfirmPassword ? (
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                  <ErrorMessage name="confirmPassword" component="div" className="text-xs text-danger font-medium" />
                </div>

                <Button className="w-full mt-2" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? t('register.submitting') : t('register.submit')}
                </Button>
              </Form>
            )}
          </Formik>

          <div className="mt-6 pt-5 border-t border-border text-center text-sm text-text-secondary">
            {t('register.haveAccount')}{' '}
            <Link to={ROUTES.login} className="text-action font-semibold hover:underline">
              {t('register.logIn')}
            </Link>
          </div>
        </div>
      </section>

      {/* Cột phải 50%: Logo Brand Panel */}
      <section className="hidden md:flex flex-1 flex-col items-center justify-center p-8 bg-brand text-white">
        <div className="flex flex-col items-center gap-6 animate-float">
          <Logo size={160} className="text-white flex-col gap-6" />
        </div>
      </section>
    </div>
  )
}
