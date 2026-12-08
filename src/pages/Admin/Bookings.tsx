import { useMemo, useState } from 'react'
import { cancelAdminBooking, getAdminBookings } from '../../api/operations'
import AdminPagination from '../../components/admin/AdminPagination'
import { TableSkeleton } from '../../components/admin/AdminSkeleton'
import { useAdminToast } from '../../components/admin/AdminToast'
import BookingIncidentsPanel from '../../components/admin/BookingIncidentsPanel'
import ResourceStatus from '../../components/admin/ResourceStatus'
import type { Booking } from '../../data/mockAdminBookings'
import BookingModal from '../../features/admin/bookings/BookingModal'
import BookingTable from '../../features/admin/bookings/BookingTable'
import { useAdminResource } from '../../hooks/useAdminResource'

type FilterTab = 'ALL' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED'

const PAGE_SIZE = 12

const filterTabs: { id: FilterTab; label: string }[] = [
  { id: 'ALL', label: 'Tất cả đơn' },
  { id: 'PROCESSING', label: 'Đang xử lý & Thực hiện' },
  { id: 'COMPLETED', label: 'Hoàn thành' },
  { id: 'CANCELLED', label: 'Đã hủy' },
]

const paymentMethodLabels: Record<string, string> = {
  CASH: 'Tiền mặt',
  WALLET: 'Ví khách hàng',
  BANK_TRANSFER_QR: 'Chuyển khoản QR',
}

function toIsoDate(value?: string): string {
  if (!value) return ''
  const trimmed = value.trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10)
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (match) {
    return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`
  }
  return ''
}

export default function AdminBookings() {
  const toast = useAdminToast()
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL')
  const resource = useAdminResource(getAdminBookings, [] as Booking[])
  const { data: bookings, setData: setBookings } = resource
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null)
  const selectedBooking = bookings.find((booking) => booking.id === selectedBookingId)
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL')
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('ALL')
  const [page, setPage] = useState(1)

  const availablePaymentMethods = useMemo(() => {
    const set = new Set<string>()
    for (const b of bookings) {
      if (b.paymentMethod && b.paymentMethod.trim()) {
        set.add(b.paymentMethod.trim())
      }
    }
    return Array.from(set)
  }, [bookings])

  const filteredBookings = useMemo(() => {
    return bookings.filter((booking) => {
      // Tab filter logic
      let matchesTab = true
      if (activeTab === 'PROCESSING') {
        matchesTab =
          booking.status === 'AWAITING_PAYMENT' ||
          booking.status === 'WAITING_STAFF' ||
          booking.status === 'SEARCHING' ||
          booking.status === 'MATCHED' ||
          booking.status === 'IN_PROGRESS'
      } else if (activeTab === 'COMPLETED') {
        matchesTab = booking.status === 'COMPLETED'
      } else if (activeTab === 'CANCELLED') {
        matchesTab = booking.status === 'CANCELLED'
      }

      // Search query logic
      const query = search.trim().toLowerCase()
      const matchesSearch =
        !query ||
        booking.id.toLowerCase().includes(query) ||
        (booking.bookingCode || '').toLowerCase().includes(query) ||
        booking.customerName.toLowerCase().includes(query) ||
        booking.customerPhone.toLowerCase().includes(query) ||
        booking.serviceName.toLowerCase().includes(query)

      // Date range filter
      const isoDate = toIsoDate(booking.bookingDate)
      const matchesDateFrom = !dateFrom || (isoDate !== '' && isoDate >= dateFrom)
      const matchesDateTo = !dateTo || (isoDate !== '' && isoDate <= dateTo)

      // Payment status & method filter
      const matchesPaymentStatus =
        paymentStatusFilter === 'ALL' || booking.paymentStatus === paymentStatusFilter
      const matchesPaymentMethod =
        paymentMethodFilter === 'ALL' || booking.paymentMethod === paymentMethodFilter

      return (
        matchesTab &&
        matchesSearch &&
        matchesDateFrom &&
        matchesDateTo &&
        matchesPaymentStatus &&
        matchesPaymentMethod
      )
    })
  }, [
    bookings,
    activeTab,
    search,
    dateFrom,
    dateTo,
    paymentStatusFilter,
    paymentMethodFilter,
  ])

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedBookings = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredBookings.slice(start, start + PAGE_SIZE)
  }, [filteredBookings, currentPage])

  const handleUpdateBooking = async (updated: Booking) => {
    try {
      await cancelAdminBooking(updated)
      const savedData = await getAdminBookings()
      setBookings(savedData)
      setSelectedBookingId(
        savedData.some((item) => item.id === updated.id) ? updated.id : null
      )
      toast.success(`Đã hủy đơn hàng #${updated.bookingCode || updated.id}.`)
    } catch (cause) {
      const msg =
        cause instanceof Error ? cause.message : 'Không thể hủy đơn hàng.'
      toast.error(msg)
      throw cause
    }
  }

  const getTabCount = (tabId: FilterTab): number => {
    if (tabId === 'ALL') return bookings.length
    if (tabId === 'PROCESSING')
      return bookings.filter(
        (b) =>
          b.status === 'AWAITING_PAYMENT' ||
          b.status === 'WAITING_STAFF' ||
          b.status === 'SEARCHING' ||
          b.status === 'MATCHED' ||
          b.status === 'IN_PROGRESS'
      ).length
    if (tabId === 'COMPLETED')
      return bookings.filter((b) => b.status === 'COMPLETED').length
    if (tabId === 'CANCELLED')
      return bookings.filter((b) => b.status === 'CANCELLED').length
    return 0
  }

  const hasExtraFilters =
    dateFrom !== '' ||
    dateTo !== '' ||
    paymentStatusFilter !== 'ALL' ||
    paymentMethodFilter !== 'ALL'

  return (
    <div className="space-y-6">
      <div id="booking-incidents" className="scroll-mt-6">
        <BookingIncidentsPanel
          bookings={bookings}
          onInspectBooking={(bookingId) => setSelectedBookingId(bookingId)}
        />
      </div>
      {resource.error && <ResourceStatus {...resource} />}

      {/* Top Header Section */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Quản trị Vận hành & Điều phối
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Quản lý đơn đặt dịch vụ
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Theo dõi trạng thái đơn hàng, giám sát luồng tự động tìm Staff hoặc khách tự chọn, xem chi tiết tùy chọn dịch vụ.
          </p>
        </div>
      </div>

      {/* Filter Tabs & Search Container */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          {/* Status Filter Tabs */}
          <div className="flex gap-1 overflow-x-auto">
            {filterTabs.map((tab) => {
              const count = getTabCount(tab.id)
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id)
                    setPage(1)
                  }}
                  className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                      isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Search Input */}
          <div className="w-full sm:w-80">
            <label className="relative block">
              <span className="sr-only">Tìm kiếm đơn hàng</span>
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                placeholder="Tìm theo Mã đơn (BK-xxx), Tên, SĐT..."
              />
            </label>
          </div>
        </div>

        {/* Row 2: Date Range & Payment Filters */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 bg-slate-50/80 px-4 py-3 text-xs sm:px-6">
          <span className="font-bold uppercase tracking-wider text-slate-600">
            Lọc nâng cao:
          </span>

          <label className="inline-flex items-center gap-1.5 font-medium text-slate-600">
            <span>Từ ngày:</span>
            <input
              type="date"
              aria-label="Từ ngày thực hiện"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 outline-none focus:border-emerald-500"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 font-medium text-slate-600">
            <span>Đến ngày:</span>
            <input
              type="date"
              aria-label="Đến ngày thực hiện"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 outline-none focus:border-emerald-500"
            />
          </label>

          <select
            aria-label="Trạng thái thanh toán"
            value={paymentStatusFilter}
            onChange={(e) => {
              setPaymentStatusFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 outline-none focus:border-emerald-500"
          >
            <option value="ALL">Tất cả TT thanh toán</option>
            <option value="PAID">Đã thanh toán</option>
            <option value="UNPAID">Chưa thanh toán</option>
            <option value="REFUNDED">Đã hoàn tiền</option>
          </select>

          <select
            aria-label="Phương thức thanh toán"
            value={paymentMethodFilter}
            onChange={(e) => {
              setPaymentMethodFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 outline-none focus:border-emerald-500"
          >
            <option value="ALL">Tất cả phương thức</option>
            {availablePaymentMethods.map((method) => (
              <option key={method} value={method}>
                {paymentMethodLabels[method] || method}
              </option>
            ))}
          </select>

          {hasExtraFilters && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('')
                setDateTo('')
                setPaymentStatusFilter('ALL')
                setPaymentMethodFilter('ALL')
                setPage(1)
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>

        {/* Data Table or Skeleton */}
        {resource.loading ? (
          <div role="status" aria-label="Đang tải dữ liệu...">
            <span className="sr-only">Đang tải dữ liệu...</span>
            <TableSkeleton rows={6} columns={6} />
          </div>
        ) : (
          <>
            <BookingTable
              bookings={paginatedBookings}
              onSelectBooking={(booking) => setSelectedBookingId(booking.id)}
            />
            <AdminPagination
              page={currentPage}
              totalPages={totalPages}
              totalItems={filteredBookings.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </section>

      {/* Detail Slide-over Modal */}
      {selectedBooking && (
        <BookingModal
          booking={selectedBooking}
          onClose={() => setSelectedBookingId(null)}
          onUpdateBooking={handleUpdateBooking}
        />
      )}
    </div>
  )
}

