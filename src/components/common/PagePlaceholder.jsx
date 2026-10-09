import { Link } from 'react-router'
import { ROUTES } from '@/constants/routes'
import './PagePlaceholder.css'

// Khung tạm cho trang chưa làm. Người nhận issue xóa component này và dựng giao diện thật.
export default function PagePlaceholder({ title, issue, children }) {
  return (
    <section className="page-placeholder">
      {issue && <span className="page-placeholder__issue">{issue}</span>}
      <h1>{title}</h1>
      <div className="page-placeholder__body">{children}</div>
      <Link to={ROUTES.home} className="btn btn-secondary btn-sm">
        Back to home
      </Link>
    </section>
  )
}
