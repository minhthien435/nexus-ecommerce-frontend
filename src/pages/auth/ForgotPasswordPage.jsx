import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Formik, Form, Field, ErrorMessage } from 'formik'
import * as Yup from 'yup'
import { authApi } from '@/api'
import { ROUTES } from '@/constants/routes'
import { useToast } from '@/hooks/useToast'
import { useCountdown } from '@/hooks/useCountdown'
import { PATTERNS } from '@/utils/validators'
import Logo from '@/components/common/Logo'
import PasswordStrength from '@/components/auth/PasswordStrength'
import './ForgotPasswordPage.css'
import './ForgotPasswordForm.css'

// TODO(BE): spec cooldown 60s cho việc gửi lại OTP
const RESEND_COOLDOWN_SECONDS = 60

// TODO(BE): chỉ dự phòng khi response thiếu expiresIn
const DEFAULT_OTP_TTL_SECONDS = 600

function formatMinutesSeconds(totalSeconds) {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function ForgotPasswordPage() {
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [alertError, setAlertError] = useState(null)
  const [alertType, setAlertType] = useState(null)
  const [otpKey, setOtpKey] = useState(0)

  const [otpEndTime, setOtpEndTime] = useState(null)
  const [resendEndTime, setResendEndTime] = useState(null)
  const [isResending, setIsResending] = useState(false)

  const navigate = useNavigate()
  const { showToast } = useToast()

  // 1. Mốc hết hạn tính bằng Date.now() + giây * 1000 trong hàm submit hoặc gửi lại, KHÔNG gọi lúc render
  const otpRemaining = useCountdown(otpEndTime)
  const resendRemaining = useCountdown(resendEndTime)

  const resetToStep1 = (newAlert = null) => {
    setStep(1)
    setEmail('')
    setResetToken('')
    setOtpEndTime(null)
    setResendEndTime(null)
    setAlertError(newAlert)
    setAlertType(null)
  }

  const handleStep1 = async (values, { setSubmitting, setErrors }) => {
    setAlertError(null)
    setAlertType(null)
    try {
      const trimmedEmail = values.email.trim()
      const res = await authApi.forgotPassword({ email: trimmedEmail })
      setEmail(res.email || trimmedEmail)

      // 4. Đọc expiresIn từ response (mock là 600)
      const now = Date.now()
      const expiresIn = typeof res?.expiresIn === 'number' ? res.expiresIn : DEFAULT_OTP_TTL_SECONDS
      setOtpEndTime(now + expiresIn * 1000)
      setResendEndTime(now + RESEND_COOLDOWN_SECONDS * 1000)

      setStep(2)
      // 6. Toast bước 1 chuẩn văn bản
      showToast({
        type: 'info',
        title: 'Đã gửi mã OTP',
        message: 'Vui lòng kiểm tra email để lấy mã OTP 6 số.',
      })
    } catch (error) {
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'Đã xảy ra lỗi, vui lòng thử lại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendOtp = async () => {
    if (resendRemaining > 0 || isResending) return
    setIsResending(true)
    setAlertError(null)
    setAlertType(null)
    try {
      const res = await authApi.forgotPassword({ email })
      const now = Date.now()
      const expiresIn = typeof res?.expiresIn === 'number' ? res.expiresIn : DEFAULT_OTP_TTL_SECONDS
      setOtpEndTime(now + expiresIn * 1000)
      setResendEndTime(now + RESEND_COOLDOWN_SECONDS * 1000)
      setOtpKey((k) => k + 1)
      showToast({
        type: 'info',
        title: 'Đã gửi lại mã OTP',
        message: 'Vui lòng kiểm tra email để lấy mã OTP 6 số.',
      })
    } catch (error) {
      setAlertError(error?.message || 'Không thể gửi lại mã OTP, vui lòng thử lại sau.')
    } finally {
      setIsResending(false)
    }
  }

  const handleStep2 = async (values, { setSubmitting, setErrors }) => {
    setAlertError(null)
    setAlertType(null)
    try {
      const res = await authApi.verifyResetOtp({ email, otp: values.otp.trim() })
      setResetToken(res.resetToken)
      setStep(3)
    } catch (error) {
      // 2. Xử lý 422 TRƯỚC khi kiểm tra fieldErrors
      if (error?.statusCode === 422 || error?.errorCode === 'UNPROCESSABLE_ENTITY') {
        setAlertError(error?.message || 'Mã OTP đã hết hạn, vui lòng gửi lại mã mới.')
        setAlertType('otp_expired')
      } else if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'Mã OTP không hợp lệ.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleStep3 = async (values, { setSubmitting, setErrors }) => {
    setAlertError(null)
    setAlertType(null)
    try {
      await authApi.resetPassword({
        resetToken,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      })
      showToast({
        type: 'success',
        title: 'Thành công',
        message: 'Mật khẩu của bạn đã được đặt lại thành công. Vui lòng đăng nhập lại.',
      })
      navigate(ROUTES.login)
    } catch (error) {
      // 2. Xử lý 422 TRƯỚC khi kiểm tra fieldErrors
      if (error?.statusCode === 422 || error?.errorCode === 'UNPROCESSABLE_ENTITY') {
        resetToStep1('Phiên đặt lại mật khẩu đã hết hạn, vui lòng yêu cầu mã mới.')
      } else if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'Đã xảy ra lỗi, vui lòng thử lại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="forgot-password-page">
      {/* Left 50%: Form */}
      <section className="forgot-password-page__form">
        <div className="forgot-password-form">
          {step === 1 && (
            <>
              <h1 className="forgot-password-form__title">Quên mật khẩu?</h1>
              <p className="forgot-password-form__subtitle">
                Đừng lo! Vui lòng nhập email của bạn, chúng tôi sẽ gửi mã OTP để đặt lại mật khẩu.
              </p>
              {alertError && (
                <div className="forgot-password-form__alert" role="alert">
                  <div>
                    <p>{alertError}</p>
                  </div>
                  <button
                    type="button"
                    className="forgot-password-form__alert-close"
                    onClick={() => {
                      setAlertError(null)
                      setAlertType(null)
                    }}
                    aria-label="Đóng thông báo lỗi"
                  >
                    ×
                  </button>
                </div>
              )}
              <Formik
                initialValues={{ email: '' }}
                validationSchema={Yup.object({
                  email: Yup.string()
                    .trim()
                    .matches(PATTERNS.email, 'Email không đúng định dạng')
                    .required('Vui lòng nhập email'),
                })}
                onSubmit={handleStep1}
              >
                {({ isSubmitting, touched, errors }) => (
                  <Form className="forgot-password-form__form">
                    <div className="forgot-password-form__field">
                      <label htmlFor="email">Địa chỉ Email</label>
                      <Field
                        type="email"
                        id="email"
                        name="email"
                        autoComplete="email"
                        aria-invalid={Boolean(touched.email && errors.email)}
                        aria-describedby={touched.email && errors.email ? 'email-error' : undefined}
                        className={`forgot-password-form__input ${touched.email && errors.email ? 'is-invalid' : ''}`}
                        placeholder="name@example.com"
                      />
                      <ErrorMessage name="email" component="div" id="email-error" className="forgot-password-form__error" />
                    </div>
                    <button type="submit" className="btn btn-primary forgot-password-form__submit" disabled={isSubmitting}>
                      {isSubmitting ? 'Đang gửi...' : 'Gửi mã OTP'}
                    </button>
                  </Form>
                )}
              </Formik>
            </>
          )}

          {step === 2 && (
            <Formik
              key={otpKey}
              initialValues={{ otp: '' }}
              validationSchema={Yup.object({
                otp: Yup.string()
                  .trim()
                  .matches(PATTERNS.otp, 'Mã OTP gồm 6 chữ số')
                  .required('Vui lòng nhập mã OTP'),
              })}
              onSubmit={handleStep2}
            >
              {({ isSubmitting, touched, errors, setFieldValue }) => (
                <>
                  <h1 className="forgot-password-form__title">Xác thực OTP</h1>
                  <p className="forgot-password-form__subtitle">
                    Nhập mã 6 số vừa được gửi đến <strong>{email}</strong>
                  </p>
                  {alertError && (
                    <div className="forgot-password-form__alert" role="alert">
                      <div>
                        <p>{alertError}</p>
                        {alertType === 'otp_expired' && (
                          <div className="forgot-password-form__alert-actions">
                            <button
                              type="button"
                              className="forgot-password-form__alert-btn"
                              onClick={handleResendOtp}
                              disabled={resendRemaining > 0 || isResending}
                            >
                              {resendRemaining > 0 ? `Gửi lại mã sau ${resendRemaining}s` : 'Gửi lại mã mới'}
                            </button>
                            <button
                              type="button"
                              className="forgot-password-form__alert-btn"
                              onClick={() => resetToStep1(null)}
                            >
                              Dùng email khác
                            </button>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="forgot-password-form__alert-close"
                        onClick={() => {
                          setAlertError(null)
                          setAlertType(null)
                        }}
                        aria-label="Đóng thông báo lỗi"
                      >
                        ×
                      </button>
                    </div>
                  )}
                  <Form className="forgot-password-form__form">
                    <div className="forgot-password-form__field">
                      <label htmlFor="otp">Mã OTP</label>
                      <Field
                        type="text"
                        id="otp"
                        name="otp"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        aria-invalid={Boolean(touched.otp && errors.otp)}
                        aria-describedby={touched.otp && errors.otp ? 'otp-error' : undefined}
                        className={`forgot-password-form__input ${touched.otp && errors.otp ? 'is-invalid' : ''}`}
                        placeholder="Nhập mã 6 số"
                        onChange={(e) => {
                          const numericValue = e.target.value.replace(/\D/g, '').slice(0, 6)
                          setFieldValue('otp', numericValue)
                        }}
                      />
                      <ErrorMessage name="otp" component="div" id="otp-error" className="forgot-password-form__error" />

                      <div className="forgot-password-form__otp-meta">
                        <span className={`forgot-password-form__otp-timer ${otpRemaining <= 0 ? 'is-expired' : ''}`}>
                          {otpRemaining > 0 ? (
                            <>
                              Mã hết hạn sau: <strong>{formatMinutesSeconds(otpRemaining)}</strong>
                            </>
                          ) : (
                            <strong>Mã OTP đã hết hạn</strong>
                          )}
                        </span>
                        <button
                          type="button"
                          className="forgot-password-form__resend-btn"
                          disabled={resendRemaining > 0 || isResending}
                          onClick={handleResendOtp}
                        >
                          {resendRemaining > 0 ? `Gửi lại mã sau ${resendRemaining}s` : 'Gửi lại mã'}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="btn btn-primary forgot-password-form__submit"
                      disabled={isSubmitting || otpRemaining <= 0}
                    >
                      {isSubmitting ? 'Đang xác thực...' : 'Xác thực OTP'}
                    </button>

                    <div className="forgot-password-form__actions-row">
                      <button
                        type="button"
                        className="forgot-password-form__link forgot-password-form__link-btn"
                        onClick={() => resetToStep1(null)}
                      >
                        ← Dùng email khác
                      </button>
                    </div>
                  </Form>
                </>
              )}
            </Formik>
          )}

          {step === 3 && (
            <>
              <h1 className="forgot-password-form__title">Đặt lại mật khẩu</h1>
              <p className="forgot-password-form__subtitle">
                Vui lòng tạo một mật khẩu mới cho tài khoản của bạn.
              </p>
              {alertError && (
                <div className="forgot-password-form__alert" role="alert">
                  <div>
                    <p>{alertError}</p>
                  </div>
                  <button
                    type="button"
                    className="forgot-password-form__alert-close"
                    onClick={() => {
                      setAlertError(null)
                      setAlertType(null)
                    }}
                    aria-label="Đóng thông báo lỗi"
                  >
                    ×
                  </button>
                </div>
              )}
              <Formik
                initialValues={{ newPassword: '', confirmPassword: '' }}
                validationSchema={Yup.object({
                  newPassword: Yup.string()
                    .matches(
                      PATTERNS.password,
                      'Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt (!@#$%^&*)'
                    )
                    .required('Vui lòng nhập mật khẩu mới'),
                  confirmPassword: Yup.string()
                    .oneOf([Yup.ref('newPassword'), null], 'Mật khẩu xác nhận không khớp')
                    .required('Vui lòng xác nhận mật khẩu'),
                })}
                onSubmit={handleStep3}
              >
                {({ isSubmitting, touched, errors, values }) => (
                  <Form className="forgot-password-form__form">
                    <div className="forgot-password-form__field forgot-password-form__password">
                      <div className="forgot-password-form__label-row">
                        <label htmlFor="newPassword">Mật khẩu mới</label>
                      </div>
                      <div className="forgot-password-form__input-wrapper">
                        <Field
                          type={showPassword ? 'text' : 'password'}
                          id="newPassword"
                          name="newPassword"
                          autoComplete="new-password"
                          aria-invalid={Boolean(touched.newPassword && errors.newPassword)}
                          aria-describedby={touched.newPassword && errors.newPassword ? 'newPassword-error' : undefined}
                          className={`forgot-password-form__input forgot-password-form__input--has-toggle ${touched.newPassword && errors.newPassword ? 'is-invalid' : ''}`}
                          placeholder="Mật khẩu mới"
                        />
                        <button
                          type="button"
                          className="forgot-password-form__toggle"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          aria-pressed={showPassword}
                        >
                          {showPassword ? 'Ẩn' : 'Hiện'}
                        </button>
                      </div>
                      <ErrorMessage name="newPassword" component="div" id="newPassword-error" className="forgot-password-form__error" />
                      <PasswordStrength value={values.newPassword} />
                    </div>

                    <div className="forgot-password-form__field forgot-password-form__password">
                      <div className="forgot-password-form__label-row">
                        <label htmlFor="confirmPassword">Xác nhận mật khẩu mới</label>
                      </div>
                      <div className="forgot-password-form__input-wrapper">
                        <Field
                          type={showPassword ? 'text' : 'password'}
                          id="confirmPassword"
                          name="confirmPassword"
                          autoComplete="new-password"
                          aria-invalid={Boolean(touched.confirmPassword && errors.confirmPassword)}
                          aria-describedby={touched.confirmPassword && errors.confirmPassword ? 'confirmPassword-error' : undefined}
                          className={`forgot-password-form__input ${touched.confirmPassword && errors.confirmPassword ? 'is-invalid' : ''}`}
                          placeholder="Nhập lại mật khẩu mới"
                        />
                      </div>
                      <ErrorMessage name="confirmPassword" component="div" id="confirmPassword-error" className="forgot-password-form__error" />
                    </div>

                    <button type="submit" className="btn btn-primary forgot-password-form__submit" disabled={isSubmitting}>
                      {isSubmitting ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
                    </button>
                  </Form>
                )}
              </Formik>
            </>
          )}

          <div className="forgot-password-form__footer">
            <p>
              Nhớ mật khẩu rồi?{' '}
              <Link to={ROUTES.login} className="forgot-password-form__link forgot-password-form__link--strong">
                Đăng nhập
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Right 50%: Brand Panel (Desktop & Tablet) */}
      <section className="forgot-password-page__brand">
        <Logo size={160} />
      </section>
    </div>
  )
}
