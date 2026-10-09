import HeroSection from '@/components/landing/HeroSection'

// Issue 5: Landing Page. Các section còn lại làm theo thứ tự trong stitch-setup.md (4.1 Home):
// TODO: LiveAuctionsSection  -> landingApi.getAuctions({ status: 'LIVE' })
// TODO: FeaturedProductsSection -> landingApi.getFeaturedProducts({ categoryId })
// TODO: FlashDealsSection    -> landingApi.getFlashDeals()
// TODO: TrustedSellersSection -> landingApi.getTrustedSellers()
// TODO: CategoriesSection    -> landingApi.getCategories()
// TODO: NewArrivalsSection   -> landingApi.getNewArrivals()
// Mỗi section là một component trong components/landing/.
export default function LandingPage() {
  return <HeroSection />
}
