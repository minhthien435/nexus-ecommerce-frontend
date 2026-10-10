import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Formik, Form, Field, ErrorMessage } from 'formik'
import * as Yup from 'yup'
import { authApi } from '@/api'
import { ROUTES } from '@/constants/routes'
import { useToast } from '@/hooks/useToast'
import './ForgotPasswordPage.css'
import './ForgotPasswordForm.css'

export default function ForgotPasswordPage() {
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [alertError, setAlertError] = useState(null)
  
  const navigate = useNavigate()
  const { showToast } = useToast()

  const handleStep1 = async (values, { setSubmitting, setErrors }) => {
    setAlertError(null)
    try {
      const res = await authApi.forgotPassword({ email: values.email.trim() })
      setEmail(res.email)
      setStep(2)
      showToast({
        type: 'info',
        title: 'Mã OTP đã được gửi',
        message: 'Vui lòng kiểm tra email của bạn để lấy mã OTP (hoặc check console do đang mock).',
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

  const handleStep2 = async (values, { setSubmitting, setErrors }) => {
    setAlertError(null)
    try {
      const res = await authApi.verifyResetOtp({ email, otp: values.otp.trim() })
      setResetToken(res.resetToken)
      setStep(3)
    } catch (error) {
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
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
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'Đã xảy ra lỗi, vui lòng thử lại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const renderAlert = () => {
    if (!alertError) return null
    return (
      <div className="forgot-password-form__alert" role="alert">
        <div><p>{alertError}</p></div>
        <button
          type="button"
          className="forgot-password-form__alert-close"
          onClick={() => setAlertError(null)}
          aria-label="Dismiss error"
        >
          ×
        </button>
      </div>
    )
  }

  return (
    <div className="forgot-password-page">
      {/* Left 50%: Brand Panel (Desktop & Tablet) */}
      <section className="forgot-password-page__brand">
        <div>
          <h2 className="forgot-password-page__headline">
            Khôi phục<br />tài khoản của bạn.
          </h2>
          <p className="forgot-password-page__lead">
            Chỉ với vài bước đơn giản, bạn có thể lấy lại quyền truy cập vào tài khoản Nexus E-commerce.
          </p>
          <ul className="forgot-password-page__points">
            <li className="forgot-password-page__point">
              <div className="forgot-password-page__point-icon">✉️</div>
              <div>
                <h3 className="forgot-password-page__point-title">Bảo mật qua Email</h3>
                <p className="forgot-password-page__point-text">
                  Mã OTP 6 số sẽ được gửi an toàn đến email bạn đã đăng ký.
                </p>
              </div>
            </li>
            <li className="forgot-password-page__point">
              <div className="forgot-password-page__point-icon">🔒</div>
              <div>
                <h3 className="forgot-password-page__point-title">Mật khẩu mới an toàn</h3>
                <p className="forgot-password-page__point-text">
                  Hãy đảm bảo mật khẩu mới của bạn có đủ chữ hoa, chữ thường và số.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      {/* Right 50%: Form */}
      <section className="forgot-password-page__form">
        <div className="forgot-password-form">
          {step === 1 && (
            <>
              <h1 className="forgot-password-form__title">Quên mật khẩu?</h1>
              <p className="forgot-password-form__subtitle">
                Đừng lo! Vui lòng nhập email của bạn, chúng tôi sẽ gửi mã OTP để đặt lại mật khẩu.
              </p>
              {renderAlert()}
              <Formik
                initialValues={{ email: '' }}
                validationSchema={Yup.object({
                  email: Yup.string().trim().email('Email không đúng định dạng').required('Vui lòng nhập email'),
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
                        className={`forgot-password-form__input ${touched.email && errors.email ? 'is-invalid' : ''}`}
                        placeholder="name@example.com"
                      />
                      <ErrorMessage name="email" component="div" className="forgot-password-form__error" />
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
            <>
              <h1 className="forgot-password-form__title">Xác thực OTP</h1>
              <p className="forgot-password-form__subtitle">
                Nhập mã 6 số vừa được gửi đến <strong>{email}</strong>
              </p>
              {renderAlert()}
              <Formik
                initialValues={{ otp: '' }}
                validationSchema={Yup.object({
                  otp: Yup.string().trim().required('Vui lòng nhập mã OTP'),
                })}
                onSubmit={handleStep2}
              >
                {({ isSubmitting, touched, errors }) => (
                  <Form className="forgot-password-form__form">
                    <div className="forgot-password-form__field">
                      <label htmlFor="otp">Mã OTP</label>
                      <Field
                        type="text"
                        id="otp"
                        name="otp"
                        className={`forgot-password-form__input ${touched.otp && errors.otp ? 'is-invalid' : ''}`}
                        placeholder="Nhập mã 6 số"
                      />
                      <ErrorMessage name="otp" component="div" className="forgot-password-form__error" />
                    </div>
                    <button type="submit" className="btn btn-primary forgot-password-form__submit" disabled={isSubmitting}>
                      {isSubmitting ? 'Đang xác thực...' : 'Xác thực OTP'}
                    </button>
                  </Form>
                )}
              </Formik>
            </>
          )}

          {step === 3 && (
            <>
              <h1 className="forgot-password-form__title">Đặt lại mật khẩu</h1>
              <p className="forgot-password-form__subtitle">
                Vui lòng tạo một mật khẩu mới cho tài khoản của bạn.
              </p>
              {renderAlert()}
              <Formik
                initialValues={{ newPassword: '', confirmPassword: '' }}
                validationSchema={Yup.object({
                  newPassword: Yup.string()
                    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, 'Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số')
                    .required('Vui lòng nhập mật khẩu mới'),
                  confirmPassword: Yup.string()
                    .oneOf([Yup.ref('newPassword'), null], 'Mật khẩu xác nhận không khớp')
                    .required('Vui lòng xác nhận mật khẩu'),
                })}
                onSubmit={handleStep3}
              >
                {({ isSubmitting, touched, errors }) => (
                  <Form className="forgot-password-form__form">
                    <div className="forgot-password-form__field forgot-password-form__password">
                      <div className="forgot-password-form__label-row">
                        <label htmlFor="newPassword">Mật khẩu mới</label>
                      </div>
                      <div style={{ position: 'relative' }}>
                        <Field
                          type={showPassword ? 'text' : 'password'}
                          id="newPassword"
                          name="newPassword"
                          className={`forgot-password-form__input forgot-password-form__input--has-toggle ${touched.newPassword && errors.newPassword ? 'is-invalid' : ''}`}
                          placeholder="Mật khẩu mới"
                        />
                        <button
                          type="button"
                          className="forgot-password-form__toggle"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      <ErrorMessage name="newPassword" component="div" className="forgot-password-form__error" />
                    </div>

                    <div className="forgot-password-form__field forgot-password-form__password">
                      <div className="forgot-password-form__label-row">
                        <label htmlFor="confirmPassword">Xác nhận mật khẩu mới</label>
                      </div>
                      <div style={{ position: 'relative' }}>
                        <Field
                          type={showPassword ? 'text' : 'password'}
                          id="confirmPassword"
                          name="confirmPassword"
                          className={`forgot-password-form__input forgot-password-form__input--has-toggle ${touched.confirmPassword && errors.confirmPassword ? 'is-invalid' : ''}`}
                          placeholder="Nhập lại mật khẩu mới"
                        />
                      </div>
                      <ErrorMessage name="confirmPassword" component="div" className="forgot-password-form__error" />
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
    </div>
  )
}
