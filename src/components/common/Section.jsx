import './Section.css'

// Khung chung cho mỗi section của trang: tiêu đề, phần phụ bên cạnh tiêu đề, link "View all".
export default function Section({ id, title, icon, badge, aside, action, children, className = '' }) {
  const titleId = id ? `${id}-title` : undefined
  return (
    <section id={id} className={`page-section ${className}`} aria-labelledby={titleId}>
      <div className="container">
        <header className="page-section__header">
          <div className="page-section__heading">
            {icon && <span className="page-section__icon material-symbols-outlined">{icon}</span>}
            <h2 id={titleId}>{title}</h2>
            {badge}
            {aside}
          </div>
          {action}
        </header>
        {children}
      </div>
    </section>
  )
}

// Thông báo lỗi kèm nút thử lại, dùng khi gọi API thất bại
export function SectionError({ error, onRetry }) {
  return (
    <div className="section-state section-state--error" role="alert">
      <span className="material-symbols-outlined" aria-hidden="true">
        error
      </span>
      <p>{error?.message || 'Could not load data.'}</p>
      <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}

// Trạng thái không có dữ liệu (SRS: hiển thị "No Data" thay vì danh sách trống)
export function SectionEmpty({ icon = 'inventory_2', message = 'No data' }) {
  return (
    <div className="section-state">
      <span className="material-symbols-outlined" aria-hidden="true">
        {icon}
      </span>
      <p>{message}</p>
    </div>
  )
}
