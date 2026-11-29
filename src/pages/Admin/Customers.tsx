import { useEffect, useMemo, useState } from 'react'
import { getCustomers, saveCustomerStatus } from '../../api/identity'
import { getAdminBookings } from '../../api/operations'
import AdminPagination from '../../components/admin/AdminPagination'
import { TableSkeleton } from '../../components/admin/AdminSkeleton'
import { useAdminToast } from '../../components/admin/AdminToast'
import {
  bookingStatusLabels,
  type Booking,
} from '../../data/mockAdminBookings'
import type { Customer, CustomerStatus } from '../../data/mockAdminCustomers'
import CustomerModal from '../../features/admin/customers/CustomerModal'
import CustomerTable from '../../features/admin/customers/CustomerTable'
import { useAdminRefresh } from '../../hooks/useAdminRefresh'

type FilterTab = 'ALL' | CustomerStatus

const PAGE_SIZE = 12

const filterTabs: { id: FilterTab; label: string }[] = [
  { id: 'ALL', label: 'Tất cả khách hàng' },
  { id: 'ACTIVE', label: 'Đang hoạt động' },
  { id: 'INACTIVE', label: 'Chưa kích hoạt' },
  { id: 'LOCKED', label: 'Bị khóa / Hạn chế' },
]

const normalizePhone = (value?: string) => (value || '').replace(/\D/g, '')

function enrichCustomersWithBookings(
  customers: Customer[],
  bookings: Booking[]
): Customer[] {
  return customers.map((customer) => {
    const custPhone = normalizePhone(customer.phone)
    const matched = bookings.filter((b) => {
      if (b.customerId && String(b.customerId) === String(customer.id)) {
        return true
      }
      const bPhone = normalizePhone(b.customerPhone)
      if (custPhone && bPhone && custPhone === bPhone) {
        return true
      }
      return false
    })

    if (matched.length === 0) {
      return {
        ...customer,
        totalBookings: customer.totalBookings ?? 0,
        totalSpent: customer.totalSpent ?? 0,
        recentBookings: Array.isArray(customer.recentBookings)
          ? customer.recentBookings
          : [],
      }
    }

    const spent = matched
      .filter((b) => b.status === 'COMPLETED' || b.paymentStatus === 'PAID')
      .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0)

    const recentBookings = matched.map((b) => ({
      id: b.bookingCode || b.id,
      serviceName: b.serviceName || 'Dịch vụ',
      date: b.bookingDate || b.createdAt,
      amount: Number(b.totalAmount || 0),
      status: bookingStatusLabels[b.status] || b.status,
    }))

    return {
      ...customer,
      totalBookings: matched.length,
      totalSpent: spent,
      recentBookings,
    }
  })
}

export default function AdminCustomers() {
  const toast = useAdminToast()
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)

  useAdminRefresh(() => setAttempt((value) => value + 1))

  useEffect(() => {
    let active = true
    setLoading(true)
    void Promise.all([
      getCustomers(),
      getAdminBookings().catch(() => [] as Booking[]),
    ])
      .then(([rawCustomers, bookings]) => {
        if (active) {
          const enriched = enrichCustomersWithBookings(rawCustomers, bookings)
          setCustomers(enriched)
          setSelectedCustomer((prev) =>
            prev ? enriched.find((c) => c.id === prev.id) ?? null : null
          )
          setError('')
        }
      })
      .catch((cause) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'Không thể tải danh sách khách hàng.'
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attempt])

  const filteredCustomers = useMemo(() => {
    return customers.filter((customer) => {
      const matchesTab = activeTab === 'ALL' || customer.status === activeTab
      const query = search.trim().toLowerCase()
      const matchesSearch =
        !query ||
        customer.fullName.toLowerCase().includes(query) ||
        customer.phone.toLowerCase().includes(query) ||
        customer.email.toLowerCase().includes(query)

      return matchesTab && matchesSearch
    })
  }, [customers, activeTab, search])

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedCustomers = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredCustomers.slice(start, start + PAGE_SIZE)
  }, [filteredCustomers, currentPage])

  const handleSaveCustomer = async (updated: Customer) => {
    try {
      await saveCustomerStatus(updated)
      setCustomers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      )
      setSelectedCustomer(null)
      if (updated.status === 'LOCKED') {
        toast.success(`Đã khóa tài khoản khách hàng "${updated.fullName}".`)
      } else {
        toast.success(`Đã cập nhật trạng thái tài khoản "${updated.fullName}".`)
      }
    } catch (cause) {
      const msg =
        cause instanceof Error ? cause.message : 'Không thể lưu trạng thái khách hàng.'
      toast.error(msg)
      throw cause
    }
  }

  const getTabCount = (tabId: FilterTab): number => {
    if (tabId === 'ALL') return customers.length
    return customers.filter((c) => c.status === tabId).length
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-sm text-red-800 shadow-2xs"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              setLoading(true)
              setAttempt((value) => value + 1)
            }}
            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Top Header Section */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Quản trị Nền tảng & Khách hàng
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Quản lý khách hàng
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Quản lý danh sách tài khoản khách hàng, theo dõi chi tiêu lũy kế và lịch sử đặt dịch vụ thực tế.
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
              <span className="sr-only">Tìm kiếm khách hàng</span>
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                placeholder="Tìm theo Tên, SĐT, Email..."
              />
            </label>
          </div>
        </div>

        {/* Customer Table or Skeleton */}
        {loading ? (
          <div role="status" aria-label="Đang tải khách hàng...">
            <span className="sr-only">Đang tải khách hàng...</span>
            <TableSkeleton rows={6} columns={6} />
          </div>
        ) : (
          <>
            <CustomerTable
              customers={paginatedCustomers}
              onSelectCustomer={(customer) => setSelectedCustomer(customer)}
            />
            <AdminPagination
              page={currentPage}
              totalPages={totalPages}
              totalItems={filteredCustomers.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </section>

      {/* Slide-over Detail & Edit Modal */}
      {selectedCustomer && (
        <CustomerModal
          customer={selectedCustomer}
          onClose={() => setSelectedCustomer(null)}
          onSaveCustomer={handleSaveCustomer}
        />
      )}
    </div>
  )
}

