import { useCallback, useSyncExternalStore } from 'react'

// true khi media query khớp, tự cập nhật khi đổi kích thước cửa sổ:
//   const isDesktop = useMediaQuery('(min-width: 1101px)')
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (callback: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', callback)
      return () => media.removeEventListener('change', callback)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}
