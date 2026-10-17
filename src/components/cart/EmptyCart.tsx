import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'

export default function EmptyCart() {
  return (
    <div className="rounded border border-line bg-surface p-8 sm:p-12 text-center max-w-xl mx-auto my-8 shadow-2xs">
      <div className="w-20 h-20 bg-surface-container mx-auto rounded-full flex items-center justify-center text-text-secondary mb-4">
        <Icon name="remove_shopping_cart" className="text-[40px] text-text-secondary" />
      </div>
      <h2 className="text-xl sm:text-2xl font-bold text-text mb-2">Your shopping cart is empty</h2>
      <p className="text-sm text-text-secondary max-w-md mx-auto mb-6 leading-relaxed">
        Looks like you haven&apos;t added anything to your cart yet. Explore thousands of verified listings and live auctions currently taking place.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          to={ROUTES.home}
          className="inline-flex items-center justify-center h-10 px-6 bg-action hover:bg-action-active text-white text-sm font-semibold rounded transition-colors"
        >
          Explore Trending Items
        </Link>
        <Link
          to={ROUTES.auctions}
          className="inline-flex items-center justify-center h-10 px-5 border border-line bg-surface hover:border-brand text-text text-sm font-semibold rounded transition-colors"
        >
          View Live Auctions
        </Link>
      </div>
    </div>
  )
}
