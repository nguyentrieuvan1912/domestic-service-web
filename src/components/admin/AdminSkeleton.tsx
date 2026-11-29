export function TableSkeleton({
  rows = 5,
  columns = 5,
}: {
  rows?: number
  columns?: number
}) {
  return (
    <div
      role="status"
      aria-label="Đang tải bảng dữ liệu"
      className="w-full animate-pulse overflow-hidden rounded-xl border border-slate-200 bg-white"
    >
      <div className="grid gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-3.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }, (_, idx) => (
          <div key={idx} className="h-3 w-20 rounded bg-slate-200/80" />
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }, (_, rIdx) => (
          <div
            key={rIdx}
            className="grid items-center gap-4 px-6 py-4"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }, (_, cIdx) => (
              <div
                key={cIdx}
                className={`h-3.5 rounded bg-slate-100 ${
                  cIdx === 0 ? 'w-28 bg-slate-200/70' : cIdx === columns - 1 ? 'ml-auto w-16' : 'w-24'
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function CardSkeleton({
  count = 4,
  columns = 4,
}: {
  count?: number
  columns?: 2 | 3 | 4
}) {
  const gridClass =
    columns === 2
      ? 'sm:grid-cols-2'
      : columns === 3
        ? 'sm:grid-cols-2 lg:grid-cols-3'
        : 'sm:grid-cols-2 lg:grid-cols-4'

  return (
    <div
      role="status"
      aria-label="Đang tải thẻ dữ liệu"
      className={`grid animate-pulse gap-4 ${gridClass}`}
    >
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="h-3 w-24 rounded bg-slate-200/80" />
          <div className="h-7 w-32 rounded bg-slate-200" />
          <div className="h-2.5 w-20 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  )
}

export default TableSkeleton
