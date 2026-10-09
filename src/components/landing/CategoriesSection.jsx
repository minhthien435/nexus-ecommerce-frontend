import { Link } from 'react-router'
import { landingApi } from '@/api'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import './CategoriesSection.css'

export default function CategoriesSection() {
  const { data, error, loading, reload } = useAsync(() => landingApi.getCategories(), [])

  return (
    <Section id="categories" title="Popular Categories">
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="category-grid">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton category-tile__skeleton" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <SectionEmpty icon="category" message="No categories yet." />
      ) : (
        <ul className="category-grid">
          {data.map((category) => (
            <li key={category.id}>
              <Link to={`${ROUTES.search}?categoryId=${category.id}`} className="category-tile">
                <span className="category-tile__icon material-symbols-outlined" aria-hidden="true">
                  {category.icon}
                </span>
                <span className="category-tile__name">{category.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
