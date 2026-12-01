export interface AdminPaginationProps {
  page: number
  totalPages?: number
  totalItems: number
  pageSize?: number
  onPageChange: (page: number) => void
  itemLabel?: string
}

function buildPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1)
  }
  const pages: (number | 'ellipsis')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)

  if (start > 2) pages.push('ellipsis')
  for (let p = start; p <= end; p++) {
    pages.push(p)
  }
  if (end < total - 1) pages.push('ellipsis')
  pages.push(total)
  return pages
}

export default function AdminPagination({
  page,
  totalPages: explicitTotalPages,
  totalItems,
  pageSize = 10,
  onPageChange,
  itemLabel = 'mục',
}: AdminPaginationProps) {
  const safePageSize = Math.max(1, pageSize)
  const totalPages = explicitTotalPages ?? Math.max(1, Math.ceil(totalItems / safePageSize))

  if (totalPages <= 1 || totalItems <= 0) {
    return null
  }

  const currentPage = Math.min(Math.max(1, page), totalPages)
  const fromItem = (currentPage - 1) * safePageSize + 1
  const toItem = Math.min(totalItems, currentPage * safePageSize)
  const pageNumbers = buildPageNumbers(currentPage, totalPages)

  return (
    <nav
      aria-label="Phân trang danh sách"
      className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 bg-white px-5 py-3.5 text-xs text-slate-500 sm:flex-row sm:px-6"
    >
      <p className="tabular-nums">
        Hiển thị <strong className="font-semibold text-slate-800">{fromItem}–{toItem}</strong> trên{' '}
        <strong className="font-semibold text-slate-800">{totalItems}</strong> {itemLabel}
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Trước
        </button>

        <div className="hidden items-center gap-1 sm:flex">
          {pageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={item === currentPage ? 'page' : undefined}
                onClick={() => onPageChange(item)}
                className={`min-w-8 rounded-lg px-2.5 py-1.5 font-semibold tabular-nums transition ${
                  item === currentPage
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'border border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item}
              </button>
            )
          )}
        </div>

        <span className="px-2 font-semibold text-slate-700 tabular-nums sm:hidden">
          {currentPage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Sau
        </button>
      </div>
    </nav>
  )
}
