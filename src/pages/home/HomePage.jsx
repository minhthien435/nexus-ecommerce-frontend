import { Navigate } from 'react-router'
import CategoriesSection from '@/components/home/CategoriesSection'
import FeaturedProductsSection from '@/components/home/FeaturedProductsSection'
import FlashDealsSection from '@/components/home/FlashDealsSection'
import LiveAuctionsSection from '@/components/home/LiveAuctionsSection'
import NewArrivalsSection from '@/components/home/NewArrivalsSection'
import TrustedSellersSection from '@/components/home/TrustedSellersSection'
import PromoCarousel from '@/components/landing/PromoCarousel'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'

// Home page mua sắm (Buyer Home, bố cục Home variant 1 của Stitch): banner khuyến mãi,
// đấu giá đang diễn ra, sản phẩm nổi bật, flash deals, người bán uy tín, danh mục, hàng mới.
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
      <LiveAuctionsSection />
      <FeaturedProductsSection />
      <FlashDealsSection />
      <TrustedSellersSection />
      <CategoriesSection />
      <NewArrivalsSection />
    </>
  )
}
