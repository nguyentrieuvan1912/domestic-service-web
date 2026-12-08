import { useEffect, useRef, useState } from 'react'
import { readSession } from '../api/identity'
import { useAdminRefresh } from './useAdminRefresh'

export function useAdminResource<T>(loader: () => Promise<T>, initial: T) {
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const refresh = useRef<() => void>(() => {})
  useAdminRefresh(() => refresh.current())
  useEffect(() => {
    let active = true, running = false, queued = false
    const owner = readSession('ADMIN')?.accessToken
    const valid = () => active && owner === readSession('ADMIN')?.accessToken
    const run = async () => {
      if (running) { queued = true; return }
      running = true
      try {
        const value = await loader()
        if (valid()) {
          setData(value)
          setLoaded(true)
          setError('')
        }
      }
      catch (cause) { if (valid()) setError(cause instanceof Error ? cause.message : 'Chưa tải được dữ liệu.') }
      finally { running = false; if (valid()) { setLoading(false); if (queued) { queued = false; void run() } } }
    }
    refresh.current = () => { void run() }
    void run()
    return () => { active = false; refresh.current = () => {} }
  }, [loader])

  const retry = () => {
    if (!loaded) setLoading(true)
    refresh.current()
  }

  return { data, setData, loading, loaded, error, retry }
}
