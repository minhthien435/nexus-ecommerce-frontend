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
import { useMediaQuery } from '@/hooks/useMediaQuery'

// Mốc lg của tailwind.config.ts (desktop > 1100px): từ đây có thanh bên
const DESKTOP = '(min-width: 1101px)'

// Home page mua sắm, bố cục có thanh bên của Stitch:
//  - desktop: banner ở trên; bên dưới là thanh bên trái (Popular Categories, Auction Filters, Top Sellers)
//    + cột phải (đấu giá đang diễn ra, flash deals, sản phẩm nổi bật, hàng mới)
//  - tablet / mobile: không có thanh bên, danh mục và người bán uy tín hiện thành section như cũ
// Khối nào chỉ tạo ở đúng kích thước màn hình đó (useMediaQuery), để không gọi API thừa.
// Mỗi section tự gọi landingApi và tự xử lý trạng thái loading / rỗng / lỗi.
export default function HomePage() {
  const { status } = useAuth()
  // Auction Filters ở thanh bên lọc mục Live Auctions
  const [auctionFilters, setAuctionFilters] = useState(NO_AUCTION_FILTERS)
  const filtersValue = useMemo(() => ({ filters: auctionFilters, setFilters: setAuctionFilters }), [auctionFilters])
  // Chỉ tạo khối của đúng kích thước màn hình: khối bị ẩn bằng CSS vẫn gọi API
  const isDesktop = useMediaQuery(DESKTOP)

  // Khi chưa đăng nhập (hoặc sau khi logout), tự động chuyển hướng ra Landing Page ('/')
  if (status === 'guest') {
    return <Navigate to={ROUTES.landing} replace />
  }

  return (
    <HomeAuctionFiltersContext value={filtersValue}>
      <PromoCarousel className="pt-6" />
      <div className="page-container grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {isDesktop && (
          <div className="pt-8">
            <HomeSidebar />
          </div>
        )}
        <SectionLayoutContext value="column">
          <div className="min-w-0">
            {!isDesktop && <CategoriesSection />}
            <LiveAuctionsSection />
            <FlashDealsSection />
            <FeaturedProductsSection />
            {!isDesktop && <TrustedSellersSection />}
            <NewArrivalsSection />
          </div>
        </SectionLayoutContext>
      </div>
    </HomeAuctionFiltersContext>
  )
}
