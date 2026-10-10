import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Formik, Form, Field, ErrorMessage } from 'formik'
import * as Yup from 'yup'
import { authApi } from '@/api'
import { ROUTES } from '@/constants/routes'
import { useToast } from '@/hooks/useToast'
import './RegisterPage.css'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [apiError, setApiError] = useState(null)

  const validationSchema = Yup.object().shape({
    fullName: Yup.string()
      .trim()
      .min(2, 'Họ tên từ 2 đến 100 ký tự')
      .max(100, 'Họ tên từ 2 đến 100 ký tự')
      .required('Vui lòng nhập họ tên'),
    email: Yup.string()
      .trim()
      .email('Email không đúng định dạng')
      .required('Vui lòng nhập email'),
    phoneNumber: Yup.string()
      .matches(/^(0|\+84)(3|5|7|8|9)\d{8}$/, 'Số điện thoại không hợp lệ')
      .required('Vui lòng nhập số điện thoại'),
    password: Yup.string()
      .matches(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{8,}$/,
        'Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt (!@#$%^&*)'
      )
      .required('Vui lòng nhập mật khẩu'),
    confirmPassword: Yup.string()
      .oneOf([Yup.ref('password'), null], 'Mật khẩu xác nhận không khớp')
      .required('Vui lòng xác nhận mật khẩu'),
  })

  const initialValues = {
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
  }

  const handleSubmit = async (values, { setSubmitting, setErrors }) => {
    setApiError(null)
    try {
      await authApi.register(values)
      showToast({
        type: 'success',
        title: 'Đăng ký thành công',
        message: 'Tài khoản của bạn đã được tạo thành công!',
      })
      navigate(ROUTES.login)
    } catch (error) {
      if (Object.keys(error.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setApiError(error.message || 'Đã xảy ra lỗi khi đăng ký.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="register-page">
      <div className="register-container">
        <div className="register-header">
          <h1>Create your account</h1>
          <p>Join Nexus E-commerce today</p>
        </div>

        {apiError && <div className="api-error-message">{apiError}</div>}

        <Formik
          initialValues={initialValues}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
        >
          {({ isSubmitting }) => (
            <Form className="register-form">
              <div className="form-group">
                <label htmlFor="fullName">Họ và tên</label>
                <Field
                  type="text"
                  id="fullName"
                  name="fullName"
                  className="form-control"
                  placeholder="Nhập họ và tên"
                />
                <ErrorMessage name="fullName" component="div" className="error-message" />
              </div>

              <div className="form-group">
                <label htmlFor="email">Email</label>
                <Field
                  type="email"
                  id="email"
                  name="email"
                  className="form-control"
                  placeholder="Nhập địa chỉ email"
                />
                <ErrorMessage name="email" component="div" className="error-message" />
              </div>

              <div className="form-group">
                <label htmlFor="phoneNumber">Số điện thoại</label>
                <Field
                  type="text"
                  id="phoneNumber"
                  name="phoneNumber"
                  className="form-control"
                  placeholder="Nhập số điện thoại"
                />
                <ErrorMessage name="phoneNumber" component="div" className="error-message" />
              </div>

              <div className="form-group">
                <label htmlFor="password">Mật khẩu</label>
                <Field
                  type="password"
                  id="password"
                  name="password"
                  className="form-control"
                  placeholder="Tạo mật khẩu"
                />
                <ErrorMessage name="password" component="div" className="error-message" />
              </div>

              <div className="form-group">
                <label htmlFor="confirmPassword">Xác nhận mật khẩu</label>
                <Field
                  type="password"
                  id="confirmPassword"
                  name="confirmPassword"
                  className="form-control"
                  placeholder="Nhập lại mật khẩu"
                />
                <ErrorMessage name="confirmPassword" component="div" className="error-message" />
              </div>

              <button
                type="submit"
                className="btn btn-primary register-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Đang xử lý...' : 'Đăng ký'}
              </button>
            </Form>
          )}
        </Formik>

        <div className="register-footer">
          <p>
            Already have an account? <Link to={ROUTES.login} className="text-link">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
