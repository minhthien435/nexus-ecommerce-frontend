import { useParams } from 'react-router'
import { getMockShop } from './_temp_shop_data'

export default function ShopDetailPage() {
  const { idOrSlug = '' } = useParams<{ idOrSlug: string }>()
  const shop = getMockShop(idOrSlug)

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="rounded-lg border border-line bg-surface p-8 text-center">
        <h1 className="text-2xl font-bold text-foreground">Shop Detail Page - Coming Soon</h1>
        <p className="text-muted mt-2">
          Viewing shop: <span className="font-semibold text-foreground">{idOrSlug}</span>
        </p>
        {shop ? (
          <div className="mt-4 p-4 rounded bg-canvas border border-line inline-block text-left text-sm space-y-1">
            <div>
              <strong>Shop Name:</strong> {shop.name}
            </div>
            <div>
              <strong>Trust Level:</strong> {shop.trustLevel} ({shop.reputationScore}/100)
            </div>
            <div>
              <strong>Products:</strong> {shop.totalProducts}
            </div>
            <div>
              <strong>Active Auctions:</strong> {shop.activeAuctionsCount}
            </div>
          </div>
        ) : (
          <p className="text-rose-500 mt-2 text-sm">Shop not found in mock data.</p>
        )}
      </div>
    </div>
  )
}
