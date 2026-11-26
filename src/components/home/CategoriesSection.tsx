import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { landingApi } from '@/api'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { localizedCategoryName } from '@/utils/category'
import { getCategoryLucideIcon } from '@/utils/categoryIcons'

const GRID = 'm-0 grid list-none grid-cols-2 gap-2.5 p-0 xs:grid-cols-4 lg:grid-cols-8'

export default function CategoriesSection() {
  const { t, i18n } = useTranslation('home')
  const { data, error, reload } = useAsync(() => landingApi.getCategories(), [])

  return (
    <Section id="categories" title={t('categories.title')}>
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : !data ? (
        <div className={GRID}>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton h-[132px] rounded border border-line" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <SectionEmpty icon="category" message={t('categories.empty')} />
      ) : (
        <ul className={GRID}>
          {data.map((category) => {
            const IconComponent = getCategoryLucideIcon(category.slug || category.name)
            const displayName = localizedCategoryName(category, i18n.language)

            return (
              <li key={category.id}>
                <Link
                  to={`${ROUTES.search}?categoryId=${category.id}`}
                  className="group flex h-full min-h-[132px] flex-col items-center justify-center gap-2 rounded border border-line bg-surface p-2 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-brand hover:shadow-2xs"
                  title={displayName}
                >
                  <div className="grid size-11 place-items-center rounded-full bg-brand-tint border border-brand-line/50 text-brand transition-all duration-200 group-hover:bg-brand group-hover:border-brand group-hover:text-white group-hover:scale-110 shadow-2xs shrink-0">
                    <IconComponent className="size-5 text-brand transition-colors duration-200 group-hover:text-white" />
                  </div>
                  <span className="w-full text-[11px] sm:text-xs font-semibold leading-tight text-text transition-colors group-hover:text-brand break-words">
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
