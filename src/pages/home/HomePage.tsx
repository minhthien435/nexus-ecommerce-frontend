import { useMemo, useState } from 'react'
import { Navigate } from 'react-router'
import { SectionLayoutContext } from '@/components/common/sectionLayout'
import CategoriesSection from '@/components/home/CategoriesSection'
import FeaturedProductsSection from '@/components/home/FeaturedProductsSection'
import FlashDealsSection from '@/components/home/FlashDealsSection'
import { HomeAuctionFiltersContext, NO_AUCTION_FILTERS } from '@/components/home/auctionFilters'
import HomeSidebar from '@/components/home/HomeSidebar'
import LiveAuctionsSection from '@/components/home/LiveAuctionsSection'
import NewArrivalsSection from '@/components/home/NewArrivalsSection'
import TrustedSellersSection from '@/components/home/TrustedSellersSection'
import PromoCarousel from '@/components/landing/PromoCarousel'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'

// Home page mua sắm, bố cục có thanh bên của Stitch:
//  - desktop: banner ở trên; bên dưới là thanh bên trái (Popular Categories, Auction Filters, Top Sellers)
//    + cột phải (đấu giá đang diễn ra, flash deals, sản phẩm nổi bật, hàng mới)
//  - tablet / mobile: không có thanh bên, danh mục và người bán uy tín hiện thành section như cũ
// Mỗi section tự gọi landingApi và tự xử lý trạng thái loading / rỗng / lỗi.
export default function HomePage() {
  const { status } = useAuth()
  // Auction Filters ở thanh bên lọc mục Live Auctions
  const [auctionFilters, setAuctionFilters] = useState(NO_AUCTION_FILTERS)
  const filtersValue = useMemo(() => ({ filters: auctionFilters, setFilters: setAuctionFilters }), [auctionFilters])

  // Khi chưa đăng nhập (hoặc sau khi logout), tự động chuyển hướng ra Landing Page ('/')
  if (status === 'guest') {
    return <Navigate to={ROUTES.landing} replace />
  }

  return (
    <HomeAuctionFiltersContext value={filtersValue}>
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
            <div className="lg:hidden">
              <TrustedSellersSection />
            </div>
            <NewArrivalsSection />
          </div>
        </SectionLayoutContext>
      </div>
    </HomeAuctionFiltersContext>
  )
}
