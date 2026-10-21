import { Link } from 'react-router'
import { landingApi } from '@/api'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { formatCategoryName } from '@/utils/category'
import { getCategoryLucideIcon } from '@/utils/categoryIcons'

const GRID = 'm-0 grid list-none grid-cols-2 gap-3 p-0 xs:grid-cols-4 md:grid-cols-8'

export default function CategoriesSection() {
  const { data, error, reload } = useAsync(() => landingApi.getCategories(), [])

  return (
    <Section id="categories" title="Popular Categories">
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : !data ? (
        <div className={GRID}>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton h-[124px] rounded border border-line" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <SectionEmpty icon="category" message="No categories yet." />
      ) : (
        <ul className={GRID}>
          {data.map((category) => {
            const IconComponent = getCategoryLucideIcon(category.slug || category.name)
            const displayName = formatCategoryName(category.name)

            return (
              <li key={category.id}>
                <Link
                  to={`${ROUTES.search}?categoryId=${category.id}`}
                  className="group flex h-full min-h-[124px] flex-col items-center justify-center gap-2.5 rounded border border-line bg-surface p-2.5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-brand hover:shadow-2xs"
                  title={displayName}
                >
                  <div className="grid size-12 place-items-center rounded-full bg-brand-tint border border-brand-line/50 text-brand transition-all duration-200 group-hover:bg-brand group-hover:border-brand group-hover:text-white group-hover:scale-110 shadow-2xs">
                    <IconComponent className="size-6 text-brand transition-colors duration-200 group-hover:text-white" />
                  </div>
                  <span className="line-clamp-2 text-xs font-semibold leading-snug text-text transition-colors group-hover:text-brand">
                    {displayName}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
