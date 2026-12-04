import { useCallback, useEffect, useRef, useState } from 'react'

export type AsyncState<T> = {
  data: T | undefined
  error: string | null
  loading: boolean
  /** Re-runs the loader; keeps the current data visible while refreshing. */
  reload: () => Promise<void>
  setData: (fn: (prev: T | undefined) => T | undefined) => void
}

type Result<T> = { key: string; data?: T; error: string | null }

/**
 * Runs an async loader whenever `deps` (primitives) change and ignores stale responses.
 * Loading is derived from whether the latest request has settled, so no state is set
 * synchronously inside effects. Pass `enabled=false` to skip loading.
 */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[], enabled = true): AsyncState<T> {
  const base = JSON.stringify(deps)
  const [tick, setTick] = useState(0)
  const [res, setRes] = useState<Result<T>>({ key: '', error: null })
  const loaderRef = useRef(loader)
  const waiters = useRef<(() => void)[]>([])
  useEffect(() => {
    loaderRef.current = loader
  })

  const reqKey = `${base}#${tick}`

  useEffect(() => {
    if (!enabled) return
    let alive = true
    loaderRef
      .current()
      .then(
        (data) => alive && setRes({ key: reqKey, data, error: null }),
        (e: unknown) =>
          alive &&
          setRes((prev) => ({
            key: reqKey,
            data: prev.key.startsWith(`${base}#`) ? prev.data : undefined,
            error: e instanceof Error ? e.message : 'Something went wrong',
          })),
      )
      .finally(() => {
        if (!alive) return
        const w = waiters.current
        waiters.current = []
        w.forEach((fn) => fn())
      })
    return () => {
      alive = false
    }
  }, [reqKey, base, enabled])

  const reload = useCallback(
    () =>
      new Promise<void>((resolve) => {
        waiters.current.push(resolve)
        setTick((t) => t + 1)
      }),
    [],
  )
  const setData = useCallback((fn: (prev: T | undefined) => T | undefined) => setRes((p) => ({ ...p, data: fn(p.data) })), [])

  const sameDeps = res.key.startsWith(`${base}#`)
  return {
    data: enabled && sameDeps ? res.data : undefined,
    error: enabled && res.key === reqKey ? res.error : null,
    loading: enabled && res.key !== reqKey,
    reload,
    setData,
  }
}
