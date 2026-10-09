import CategoriesSection from '@/components/landing/CategoriesSection'
import FeaturedProductsSection from '@/components/landing/FeaturedProductsSection'
import FlashDealsSection from '@/components/landing/FlashDealsSection'
import HeroSection from '@/components/landing/HeroSection'
import LiveAuctionsSection from '@/components/landing/LiveAuctionsSection'
import NewArrivalsSection from '@/components/landing/NewArrivalsSection'
import TrustedSellersSection from '@/components/landing/TrustedSellersSection'

// Issue 5: Landing Page, bố cục theo Home variant 1 (auction-first) của bản Stitch.
// Mỗi section tự gọi landingApi và tự xử lý trạng thái loading / rỗng / lỗi.
export default function LandingPage() {
  return (
    <>
      <HeroSection />
      <LiveAuctionsSection />
      <FeaturedProductsSection />
      <FlashDealsSection />
      <TrustedSellersSection />
      <CategoriesSection />
      <NewArrivalsSection />
    </>
  )
}
