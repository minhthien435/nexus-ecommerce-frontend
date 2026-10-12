import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'

export default function NotFoundPage() {
  return (
    <PlaceholderPage>
      <PagePlaceholder title="Page not found">
        <p>This page does not exist or the link is incorrect.</p>
      </PagePlaceholder>
    </PlaceholderPage>
  )
}
