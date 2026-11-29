import { CardSkeleton, TableSkeleton } from './AdminSkeleton'

export { CardSkeleton, TableSkeleton }

export default function ResourceStatus({
  loading,
  error,
  retry,
  variant = 'inline',
  rows = 5,
  columns = 5,
}: {
  loading: boolean
  error: string
  retry: () => void
  variant?: 'inline' | 'table' | 'cards'
  rows?: number
  columns?: number
}) {
  return (
    <>
      {loading &&
        (variant === 'table' ? (
          <TableSkeleton rows={rows} columns={columns} />
        ) : variant === 'cards' ? (
          <CardSkeleton count={rows} columns={columns === 2 || columns === 3 ? columns : 4} />
        ) : (
          <div
            role="status"
            className="flex animate-pulse items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-500 shadow-2xs"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Đang tải dữ liệu…</span>
            <span className="ml-auto hidden h-2.5 w-24 rounded bg-slate-100 sm:inline-block" />
          </div>
        ))}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs font-medium text-rose-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-lg border border-rose-200 bg-white px-3 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            Thử lại
          </button>
        </div>
      )}
    </>
  )
}
