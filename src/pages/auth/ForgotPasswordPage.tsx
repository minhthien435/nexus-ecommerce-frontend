import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Formik, Form, Field, ErrorMessage, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { authApi, toApiError } from '@/api'
import { ROUTES } from '@/constants/routes'
import { useToast } from '@/hooks/useToast'
import Logo from '@/components/common/Logo'
import { getEmailDomainError, PATTERNS } from '@/utils/validators'
import EmailSuggestions from '@/components/common/EmailSuggestions'
import { Button } from '@/components/ui/button'

type EmailValues = { email: string }
type OtpValues = { otp: string }
type ResetValues = { newPassword: string; confirmPassword: string }

export default function ForgotPasswordPage() {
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
        title: 'OTP code sent',
        message: 'Please check your email for the verification code (or check console if in mock mode).',
      })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'An error occurred. Please try again.')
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
        setAlertError(error?.message || 'Invalid or expired OTP code.')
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
        title: 'Success',
        message: 'Your password has been reset successfully. Please log in.',
      })
      navigate(ROUTES.login)
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'An error occurred. Please try again.')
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
          aria-label="Dismiss error"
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
              <h1 className="text-2xl font-bold text-text mb-2">Forgot password?</h1>
              <p className="text-sm text-text-secondary mb-6">
                Don&apos;t worry! Enter your email address and we&apos;ll send you an OTP to reset your password.
              </p>
              {renderAlert()}
              <Formik
                initialValues={{ email: '' }}
                validationSchema={Yup.object({
                  email: Yup.string()
                    .trim()
                    .email('Please enter a valid email address')
                    .test('valid-email-domain', function (val) {
                      const err = getEmailDomainError(val, 'en')
                      if (err) return this.createError({ message: err })
                      return true
                    })
                    .required('Please enter your email address'),
                })}
                onSubmit={handleStep1}
              >
                {({ isSubmitting, touched, errors, values, setFieldValue }) => (
                  <Form className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="email" className="text-sm font-semibold text-text">Email address</label>
                      <Field
                        type="email"
                        id="email"
                        name="email"
                        list="forgot-email-suggestions"
                        className={`w-full h-10 px-3 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                          touched.email && errors.email ? 'border-danger' : 'border-border'
                        }`}
                        placeholder="name@example.com"
                        autoComplete="email"
                      />
                      <EmailSuggestions
                        value={values.email}
                        onChange={(val) => setFieldValue('email', val)}
                        datalistId="forgot-email-suggestions"
                        lang="en"
                      />
                      <ErrorMessage name="email" component="div" className="text-xs text-danger font-medium" />
                    </div>
                    <Button className="w-full mt-2" type="submit" disabled={isSubmitting}>
                      {isSubmitting ? 'Sending...' : 'Send OTP'}
                    </Button>
                  </Form>
                )}
              </Formik>
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="text-2xl font-bold text-text mb-2">Verify OTP</h1>
              <p className="text-sm text-text-secondary mb-6">
                Enter the 6-digit code sent to <strong>{email}</strong>
              </p>
              {renderAlert()}
              <Formik
                initialValues={{ otp: '' }}
                validationSchema={Yup.object({
                  otp: Yup.string()
                    .trim()
                    .matches(PATTERNS.otp, 'OTP code must be 6 digits')
                    .required('Please enter the OTP code'),
                })}
                onSubmit={handleStep2}
              >
                {({ isSubmitting, touched, errors }) => (
                  <Form className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="otp" className="text-sm font-semibold text-text">OTP Code</label>
                      <Field
                        type="text"
                        id="otp"
                        name="otp"
                        className={`w-full h-10 px-3 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                          touched.otp && errors.otp ? 'border-danger' : 'border-border'
                        }`}
                        placeholder="Enter 6-digit code"
                      />
                      <ErrorMessage name="otp" component="div" className="text-xs text-danger font-medium" />
                    </div>
                    <Button className="w-full mt-2" type="submit" disabled={isSubmitting}>
                      {isSubmitting ? 'Verifying...' : 'Verify OTP'}
                    </Button>
                  </Form>
                )}
              </Formik>
            </>
          )}

          {step === 3 && (
            <>
              <h1 className="text-2xl font-bold text-text mb-2">Reset Password</h1>
              <p className="text-sm text-text-secondary mb-6">
                Please create a new password for your account.
              </p>
              {renderAlert()}
              <Formik
                initialValues={{ newPassword: '', confirmPassword: '' }}
                validationSchema={Yup.object({
                  newPassword: Yup.string()
                    // BR-01: cùng quy tắc mật khẩu với đăng ký và Backend
                    .matches(PATTERNS.password, 'Min 8 characters, with uppercase, lowercase, number and special character (!@#$%^&*)')
                    .required('Please enter a new password'),
                  confirmPassword: Yup.string()
                    .oneOf([Yup.ref('newPassword')], 'Passwords do not match')
                    .required('Please confirm your new password'),
                })}
                onSubmit={handleStep3}
              >
                {({ isSubmitting, touched, errors }) => (
                  <Form className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="newPassword" className="text-sm font-semibold text-text">New Password</label>
                      </div>
                      <div className="relative">
                        <Field
                          type={showPassword ? 'text' : 'password'}
                          id="newPassword"
                          name="newPassword"
                          className={`w-full h-10 pl-3 pr-10 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                            touched.newPassword && errors.newPassword ? 'border-danger' : 'border-border'
                          }`}
                          placeholder="New password"
                        />
                        <button
                          type="button"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-text-secondary hover:text-text cursor-pointer"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      <ErrorMessage name="newPassword" component="div" className="text-xs text-danger font-medium" />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="confirmPassword" className="text-sm font-semibold text-text">Confirm New Password</label>
                      </div>
                      <div className="relative">
                        <Field
                          type={showPassword ? 'text' : 'password'}
                          id="confirmPassword"
                          name="confirmPassword"
                          className={`w-full h-10 pl-3 pr-10 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                            touched.confirmPassword && errors.confirmPassword ? 'border-danger' : 'border-border'
                          }`}
                          placeholder="Confirm new password"
                        />
                      </div>
                      <ErrorMessage name="confirmPassword" component="div" className="text-xs text-danger font-medium" />
                    </div>

                    <Button className="w-full mt-2" type="submit" disabled={isSubmitting}>
                      {isSubmitting ? 'Updating...' : 'Reset Password'}
                    </Button>
                  </Form>
                )}
              </Formik>
            </>
          )}

          <div className="mt-6 pt-5 border-t border-border text-center text-sm text-text-secondary">
            <p className="m-0">
              Remembered your password?{' '}
              <Link to={ROUTES.login} className="text-action font-semibold hover:underline">
                Log in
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
