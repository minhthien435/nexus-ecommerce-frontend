import { Navigate } from 'react-router'
import { SectionLayoutContext } from '@/components/common/sectionLayout'
import CategoriesSection from '@/components/home/CategoriesSection'
import FeaturedProductsSection from '@/components/home/FeaturedProductsSection'
import FlashDealsSection from '@/components/home/FlashDealsSection'
import HomeSidebar from '@/components/home/HomeSidebar'
import LiveAuctionsSection from '@/components/home/LiveAuctionsSection'
import NewArrivalsSection from '@/components/home/NewArrivalsSection'
import TrustedSellersSection from '@/components/home/TrustedSellersSection'
import PromoCarousel from '@/components/landing/PromoCarousel'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'

// Home page mua sắm, bố cục có thanh bên của Stitch:
//  - desktop: banner ở trên; bên dưới là khung Filters bên trái (giống trang tìm kiếm, chọn xong mở /search)
//    + cột phải (đấu giá, flash deals, sản phẩm nổi bật, người bán uy tín, hàng mới)
//  - tablet / mobile: không có thanh bên, danh mục hiện thành section như cũ
// Mỗi section tự gọi landingApi và tự xử lý trạng thái loading / rỗng / lỗi.
export default function HomePage() {
  const { status } = useAuth()

  // Khi chưa đăng nhập (hoặc sau khi logout), tự động chuyển hướng ra Landing Page ('/')
  if (status === 'guest') {
    return <Navigate to={ROUTES.landing} replace />
  }

  return (
    <>
      <PromoCarousel className="pt-6" />
      <div className="page-container grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="pt-8 max-lg:hidden">
          <HomeSidebar />
        </div>
        <SectionLayoutContext value="column">
          <div className="min-w-0">
            <div className="lg:hidden">
              <CategoriesSection />
            </div>
            <LiveAuctionsSection />
            <FlashDealsSection />
            <FeaturedProductsSection />
            <TrustedSellersSection />
            <NewArrivalsSection />
          </div>
        </SectionLayoutContext>
      </div>
    </>
  )
}
