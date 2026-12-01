import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, type ReactNode } from 'react'

export type AdminToastType = 'success' | 'error' | 'info'

export interface AdminToastItem {
  id: string
  type: AdminToastType
  title?: string
  message: string
  durationMs?: number
}

export interface AdminToastApi {
  show: (type: AdminToastType, message: string, title?: string, durationMs?: number) => void
  success: (message: string, title?: string) => void
  error: (message: string, title?: string) => void
  info: (message: string, title?: string) => void
  dismiss: (id: string) => void
}

const dispatchFallbackToast = (type: AdminToastType, message: string, title?: string, durationMs?: number) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('admin-toast', {
        detail: { type, message, title, durationMs },
      })
    )
  }
}

const defaultToastApi: AdminToastApi = {
  show: (type, message, title, durationMs) => dispatchFallbackToast(type, message, title, durationMs),
  success: (message, title) => dispatchFallbackToast('success', message, title),
  error: (message, title) => dispatchFallbackToast('error', message, title),
  info: (message, title) => dispatchFallbackToast('info', message, title),
  dismiss: () => undefined,
}

export const AdminToastContext = createContext<AdminToastApi>(defaultToastApi)

export function useAdminToast(): AdminToastApi {
  return useContext(AdminToastContext)
}

const typeStyles: Record<
  AdminToastType,
  {
    container: string
    iconBox: string
    defaultTitle: string
    iconPath: string
  }
> = {
  success: {
    container: 'border-emerald-200/90 bg-white text-slate-800 shadow-lg shadow-slate-900/5',
    iconBox: 'bg-emerald-50 text-emerald-600 border border-emerald-200/70',
    defaultTitle: 'Thành công',
    iconPath: 'M5 13l4 4L19 7',
  },
  error: {
    container: 'border-rose-200/90 bg-white text-slate-800 shadow-lg shadow-slate-900/5',
    iconBox: 'bg-rose-50 text-rose-600 border border-rose-200/70',
    defaultTitle: 'Không thể thực hiện',
    iconPath: 'M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z',
  },
  info: {
    container: 'border-indigo-200/90 bg-white text-slate-800 shadow-lg shadow-slate-900/5',
    iconBox: 'bg-indigo-50 text-indigo-600 border border-indigo-200/70',
    defaultTitle: 'Thông báo hệ thống',
    iconPath: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  },
}

export function AdminToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<AdminToastItem[]>([])
  const prefix = useId()

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((item) => item.id !== id))
  }, [])

  const show = useCallback(
    (type: AdminToastType, message: string, title?: string, durationMs = 3500) => {
      const id = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((current) => [...current.slice(-4), { id, type, title, message, durationMs }])
      if (durationMs > 0) {
        window.setTimeout(() => {
          dismiss(id)
        }, durationMs)
      }
    },
    [dismiss, prefix]
  )

  useEffect(() => {
    const handleCustomEvent = (event: Event) => {
      const detail = (event as CustomEvent<{
        type?: AdminToastType
        message?: string
        title?: string
        durationMs?: number
      }>).detail
      if (detail?.message) {
        show(detail.type || 'info', detail.message, detail.title, detail.durationMs)
      }
    }
    window.addEventListener('admin-toast', handleCustomEvent)
    return () => window.removeEventListener('admin-toast', handleCustomEvent)
  }, [show])

  const api = useMemo<AdminToastApi>(
    () => ({
      show,
      success: (message, title) => show('success', message, title),
      error: (message, title) => show('error', message, title),
      info: (message, title) => show('info', message, title),
      dismiss,
    }),
    [show, dismiss]
  )

  return (
    <AdminToastContext.Provider value={api}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          className="pointer-events-none fixed right-4 top-4 z-[70] flex w-full max-w-sm flex-col gap-2.5"
        >
          {toasts.map((item) => {
            const style = typeStyles[item.type]
            return (
              <div
                key={item.id}
                role={item.type === 'error' ? 'alert' : 'status'}
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 transition-all duration-200 ${style.container}`}
              >
                <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${style.iconBox}`}>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={style.iconPath} />
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900">{item.title || style.defaultTitle}</p>
                  <p className="mt-0.5 break-words text-xs leading-5 text-slate-600">{item.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Đóng thông báo"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  ×
                </button>
              </div>
            )
          })}
        </div>
      )}
    </AdminToastContext.Provider>
  )
}

export default AdminToastProvider
