import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

export interface CommandItem {
  id: string
  label: string
  path: string
  category: string
  keywords: string
  iconPath: string
}

const commandItems: CommandItem[] = [
  {
    id: 'dashboard',
    label: 'Tổng quan',
    path: '/admin/dashboard',
    category: 'Vận hành & Báo cáo',
    keywords: 'dashboard tong quan kpi bao cao nhanh trang chu',
    iconPath: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  },
  {
    id: 'services',
    label: 'Dịch vụ',
    path: '/admin/services',
    category: 'Danh mục & Nội dung',
    keywords: 'services dich vu danh muc goi addon banner quang cao',
    iconPath: 'M4 7h16v14H4z M8 7V3h8v4 M4 12h16 M10 12v3h4v-3',
  },
  {
    id: 'candidates',
    label: 'Ứng viên tuyển dụng',
    path: '/admin/candidates',
    category: 'Nhân sự',
    keywords: 'candidates ung vien tuyen dung cho duyet dao tao danh gia kanban',
    iconPath: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 8l2 2 3-3',
  },
  {
    id: 'staff',
    label: 'Nhân viên',
    path: '/admin/staff',
    category: 'Nhân sự',
    keywords: 'staff nhan vien doi tac cap bac ky nang khu vuc kpi',
    iconPath: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-4',
  },
  {
    id: 'customers',
    label: 'Khách hàng',
    path: '/admin/customers',
    category: 'Khách hàng & Đơn hàng',
    keywords: 'customers khach hang tai khoan khoa mo khoa',
    iconPath: 'M20 21v-2a7 7 0 0 0-14 0v2 M13 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  },
  {
    id: 'bookings',
    label: 'Đơn đặt dịch vụ',
    path: '/admin/bookings',
    category: 'Khách hàng & Đơn hàng',
    keywords: 'bookings don dat dich vu don hang dieu phoi su co huy don',
    iconPath: 'M5 5h14v16H5z M9 3h6v4H9z M9 12h6 M9 16h6',
  },
  {
    id: 'promotions',
    label: 'Khuyến mãi',
    path: '/admin/promotions',
    category: 'Danh mục & Nội dung',
    keywords: 'promotions khuyen mai voucher ma giam gia uu dai',
    iconPath: 'M3 12V3h9l9 9-9 9z M7 7h.01',
  },
  {
    id: 'transactions',
    label: 'Tài chính & Giao dịch',
    path: '/admin/transactions',
    category: 'Tài chính',
    keywords: 'transactions tai chinh giao dich rut tien nap tien doi soat hoa don',
    iconPath: 'M3 5h18v15H3z M3 9h18 M15 14h3',
  },
  {
    id: 'reviews',
    label: 'Đánh giá & Hỗ trợ',
    path: '/admin/reviews',
    category: 'Khách hàng & Đơn hàng',
    keywords: 'reviews danh gia ho tro khieu nai cong dong kiem duyet',
    iconPath: 'M21 15a3 3 0 0 1-3 3H8l-5 3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z M7 8h10 M7 12h7',
  },
  {
    id: 'analytics',
    label: 'Thống kê & Báo cáo',
    path: '/admin/analytics',
    category: 'Vận hành & Báo cáo',
    keywords: 'analytics thong ke bao cao bieu do doanh thu xuat excel pdf',
    iconPath: 'M4 3v18h17 M8 17v-5 M13 17V7 M18 17v-8',
  },
  {
    id: 'blog',
    label: 'Bài viết & Studio',
    path: '/admin/blog',
    category: 'Danh mục & Nội dung',
    keywords: 'blog bai viet studio tin tuc soan thao',
    iconPath: 'M4 3h12l4 4v14H4z M8 8h4 M8 12h8 M8 16h8',
  },
  {
    id: 'discipline',
    label: 'Thưởng & Phạt',
    path: '/admin/discipline',
    category: 'Nhân sự',
    keywords: 'discipline thuong phat ky luat canh bao don quen',
    iconPath: 'M12 3v18 M4 7h16 M6 7l-4 7h8z M18 7l-4 7h8z M8 21h8',
  },
  {
    id: 'knowledge',
    label: 'Tri thức trợ lý AI',
    path: '/admin/knowledge',
    category: 'Danh mục & Nội dung',
    keywords: 'knowledge tri thuc tro ly ai rag tai lieu faq',
    iconPath: 'M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H4z M13 7a3 3 0 0 1 3-3h5v14h-4a4 4 0 0 0-4 3 M7 8h3 M7 12h3 M16 8h2 M16 12h2',
  },
]

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

export default function AdminCommandPalette() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const filteredItems = useMemo(() => {
    const q = normalizeSearch(query)
    if (!q) return commandItems
    return commandItems.filter((item) =>
      normalizeSearch(`${item.label} ${item.category} ${item.keywords} ${item.path}`).includes(q)
    )
  }, [query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query, open])

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [])

  useEffect(() => {
    if (open) {
      setQuery('')
      window.setTimeout(() => inputRef.current?.focus(), 10)
    }
  }, [open])

  const selectItem = (item: CommandItem) => {
    setOpen(false)
    navigate(item.path)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Tìm nhanh trang quản trị (Ctrl+K)"
        className="inline-flex h-9 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-xs font-medium text-slate-500 transition hover:border-slate-300 hover:bg-slate-100/80 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-500"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5 shrink-0 text-slate-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <span className="hidden sm:inline">Tìm nhanh trang...</span>
        <kbd className="hidden rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-500 shadow-2xs md:inline-block">
          Ctrl+K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[65] flex items-start justify-center bg-slate-950/40 p-4 pt-[12vh] backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Tìm kiếm nhanh phân hệ quản trị"
            className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                setOpen(false)
              } else if (event.key === 'ArrowDown') {
                event.preventDefault()
                if (filteredItems.length > 0) {
                  setActiveIndex((prev) => (prev + 1) % filteredItems.length)
                }
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                if (filteredItems.length > 0) {
                  setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length)
                }
              } else if (event.key === 'Enter' && filteredItems[activeIndex]) {
                event.preventDefault()
                selectItem(filteredItems[activeIndex])
              }
            }}
          >
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0 text-slate-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Gõ tên trang cần mở (có dấu hoặc không dấu)..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filteredItems.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  Không tìm thấy phân hệ phù hợp với "{query}"
                </p>
              ) : (
                <ul role="listbox" aria-label="Kết quả tìm kiếm phân hệ" className="space-y-0.5">
                  {filteredItems.map((item, idx) => {
                    const isSelected = idx === activeIndex
                    return (
                      <li key={item.id} role="option" aria-selected={isSelected}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => selectItem(item)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                            isSelected
                              ? 'bg-emerald-50/90 text-emerald-950'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                                isSelected
                                  ? 'border-emerald-200 bg-white text-emerald-600'
                                  : 'border-slate-200/80 bg-slate-50 text-slate-500'
                              }`}
                            >
                              <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                className="h-4 w-4"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d={item.iconPath} />
                              </svg>
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold">{item.label}</p>
                              <p className="truncate text-[11px] text-slate-400">{item.category}</p>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-medium ${
                              isSelected ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            Mở ↵
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <footer className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[11px] text-slate-400">
              <div className="flex items-center gap-3">
                <span>
                  <strong className="font-semibold text-slate-600">↑↓</strong> Di chuyển
                </span>
                <span>
                  <strong className="font-semibold text-slate-600">↵</strong> Đi tới trang
                </span>
              </div>
              <span>13 phân hệ quản trị</span>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}
