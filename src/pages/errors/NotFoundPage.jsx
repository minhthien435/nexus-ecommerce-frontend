import PagePlaceholder from '@/components/common/PagePlaceholder'

export default function NotFoundPage() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 16px' }}>
      <PagePlaceholder title="Page not found">
        <p>Trang này chưa có hoặc đường dẫn không đúng.</p>
      </PagePlaceholder>
    </div>
  )
}
