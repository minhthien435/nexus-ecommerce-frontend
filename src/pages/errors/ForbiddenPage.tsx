import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'

export default function ForbiddenPage() {
  return (
    <PlaceholderPage>
      <PagePlaceholder title="403 - Access denied">
        <p>Your account does not have permission to view this page.</p>
      </PagePlaceholder>
    </PlaceholderPage>
  )
}
