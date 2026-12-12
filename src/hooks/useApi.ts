import { useCallback, useEffect, useState, type DependencyList } from 'react'
import { errorMessage } from '../api/client'

interface State<T> {
  key: string | null
  data: T | undefined
  error: string | null
}

/**
 * Loads data from an async function and re-runs whenever `deps` change.
 * Keeps the previous data while reloading so lists don't flicker.
 */
export function useApi<T>(fn: () => Promise<T>, deps: DependencyList = []) {
  const [tick, setTick] = useState(0)
  const key = `${JSON.stringify(deps)}#${tick}`
  const [state, setState] = useState<State<T>>({ key: null, data: undefined, error: null })

  useEffect(() => {
    let alive = true
    fn().then(
      (data) => alive && setState({ key, data, error: null }),
      (err) => alive && setState((s) => ({ key, data: s.data, error: errorMessage(err) })),
    )
    return () => {
      alive = false
    }
    // `fn` is intentionally excluded: callers pass inline closures; `deps` drive reloading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  const setData = useCallback((updater: T | ((prev: T | undefined) => T)) => {
    setState((s) => ({ ...s, data: typeof updater === 'function' ? (updater as (p: T | undefined) => T)(s.data) : updater }))
  }, [])

  return {
    data: state.data,
    error: state.key === key ? state.error : null,
    loading: state.key !== key,
    reload,
    setData,
  }
}
