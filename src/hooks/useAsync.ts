import { useCallback, useEffect, useState, type DependencyList } from 'react'

interface AsyncResult<T> {
  key: string | null
  data: T | undefined
  error: unknown
}

// Gọi một hàm async (thường là hàm trong @/api) và theo dõi trạng thái.
//
//   const { data, error, loading, reload } = useAsync(() => landingApi.getAuctions({ limit: 5 }), [])
//
// deps giống useEffect: đổi deps thì gọi lại. loading = true cho tới khi lần gọi mới nhất xong.
export function useAsync<T>(asyncFn: () => Promise<T>, deps: DependencyList = []) {
  const [reloadCount, setReloadCount] = useState(0)
  const key = JSON.stringify(deps) + ':' + reloadCount
  const [result, setResult] = useState<AsyncResult<T>>({ key: null, data: undefined, error: null })

  useEffect(() => {
    let active = true
    asyncFn()
      .then((data) => {
        if (active) setResult({ key, data, error: null })
      })
      .catch((error: unknown) => {
        if (active) setResult({ key, data: undefined, error })
      })
    return () => {
      active = false
    }
    // asyncFn đổi mỗi lần render, chỉ gọi lại khi key (deps + reload) đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const reload = useCallback(() => setReloadCount((n) => n + 1), [])
  // Sửa dữ liệu đang hiện mà không gọi lại API, ví dụ dùng luôn kết quả POST / PATCH vừa trả về
  const setData = useCallback(
    (update: (data: T | undefined) => T | undefined) => setResult((r) => ({ ...r, data: update(r.data) })),
    [],
  )
  const loading = result.key !== key

  return {
    // Đang tải lại thì vẫn giữ dữ liệu cũ để giao diện không bị nháy
    data: result.data,
    error: loading ? null : result.error,
    loading,
    reload,
    setData,
  }
}
