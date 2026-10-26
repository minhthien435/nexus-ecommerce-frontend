import { ScrollRestoration } from 'react-router'

// Sang trang mới thì lên đầu trang, bấm Back thì về đúng chỗ đang xem.
// Key theo pathname: chỉ đổi query (?page=, bộ lọc) thì giữ nguyên vị trí, trang tự cuộn nếu cần
export default function PageScrollRestoration() {
  return <ScrollRestoration getKey={(location) => location.pathname} />
}
