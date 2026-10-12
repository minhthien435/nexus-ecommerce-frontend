import { Link } from 'react-router'
import { landingApi } from '@/api'
import Icon from '@/components/common/Icon'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'

const GRID = 'm-0 grid list-none grid-cols-4 gap-2 p-0 md:grid-cols-8'

export default function CategoriesSection() {
  const { data, error, loading, reload } = useAsync(() => landingApi.getCategories(), [])

  return (
    <Section id="categories" title="Popular Categories">
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className={GRID}>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton h-[118px]" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <SectionEmpty icon="category" message="No categories yet." />
      ) : (
        <ul className={GRID}>
          {data.map((category) => (
            <li key={category.id}>
              <Link
                to={`${ROUTES.search}?categoryId=${category.id}`}
                className="group flex h-full flex-col items-center gap-2 rounded border border-line bg-surface px-1 py-3 text-center transition-colors duration-200 hover:border-action xs:px-2 xs:py-4"
              >
                <Icon
                  name={category.icon}
                  className="grid size-11 place-items-center rounded-full bg-brand-tint text-[22px] text-action transition-colors duration-200 group-hover:bg-action group-hover:text-white xs:size-[52px] xs:text-[26px]"
                />
                <span className="text-xs leading-[1.3] font-medium xs:text-[13px]">{category.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
