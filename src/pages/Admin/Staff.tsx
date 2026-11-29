import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { getAdminCatalog } from '../../api/operations'
import AdminPagination from '../../components/admin/AdminPagination'
import { TableSkeleton } from '../../components/admin/AdminSkeleton'
import { useAdminToast } from '../../components/admin/AdminToast'
import StaffProvisionDialog from '../../components/admin/StaffProvisionDialog'
import type { Service } from '../../data/mockAdminServices'
import type { Staff, StaffStatus } from '../../data/mockAdminStaff'
import StaffModal from '../../features/admin/staff/StaffModal'
import StaffTable from '../../features/admin/staff/StaffTable'
import { useAdminRefresh } from '../../hooks/useAdminRefresh'
import { getAdminStaffList, saveAdminStaff } from '../../services/admin/staff.service'

type StaffTab = StaffStatus

const PAGE_SIZE = 12

const tabs: { id: StaffTab; label: string }[] = [
  { id: 'ACTIVE', label: 'Đang hoạt động' },
  { id: 'INACTIVE', label: 'Tạm ngưng' },
  { id: 'LOCKED', label: 'Bị khóa / Hạn chế' },
]

const legacyAreaLabels: Record<string, string> = {
  'quan-1': 'Quận 1',
  'quan-2': 'Quận 2',
  'quan-3': 'Quận 3',
  'quan-7': 'Quận 7',
  'quan-binh-thanh': 'Bình Thạnh',
  'quan-tan-binh': 'Tân Bình',
}

function formatAreaLabel(areaId: string): string {
  return legacyAreaLabels[areaId] || areaId
}

export default function AdminStaff() {
  const toast = useAdminToast()
  const [provisionOpen, setProvisionOpen] = useState(false)
  const [filterMonth, setFilterMonth] = useState('CURRENT')
  const [activeTab, setActiveTab] = useState<StaffTab>('ACTIVE')
  const [staffList, setStaffList] = useState<Staff[]>([])
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const focusStaffId = params.get('staffId')
  const focusedStaff = useRef<string | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)

  useAdminRefresh(() => setAttempt((value) => value + 1), 30000)

  const [services, setServices] = useState<Service[]>([])
  useEffect(() => {
    void getAdminCatalog()
      .then((data) => setServices(data.services))
      .catch((cause) => setError(cause.message))
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    void getAdminStaffList(filterMonth)
      .then((data) => {
        if (active) {
          setStaffList(data)
          setError('')
          if (focusStaffId && focusedStaff.current !== focusStaffId) {
            const person = data.find((item) => item.id === focusStaffId)
            if (person) {
              focusedStaff.current = focusStaffId
              setEditingStaff(person)
              setIsModalOpen(true)
            }
          }
        }
      })
      .catch((cause) => {
        if (active) setError(cause.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attempt, filterMonth, focusStaffId])

  // Advanced Filters State
  const [filterArea, setFilterArea] = useState('ALL')
  const [filterRank, setFilterRank] = useState('ALL')
  const [sortBy, setSortBy] = useState('DEFAULT')

  // Nạp danh sách khu vực thực tế từ danh sách nhân viên hiện có
  const availableAreas = useMemo(() => {
    const set = new Set<string>()
    for (const member of staffList) {
      if (Array.isArray(member.areaIds)) {
        for (const area of member.areaIds) {
          if (area && area.trim()) set.add(area.trim())
        }
      }
    }
    return Array.from(set)
      .map((id) => ({ id, label: formatAreaLabel(id) }))
      .sort((a, b) => a.label.localeCompare(b.label, 'vi'))
  }, [staffList])

  const visibleStaff = useMemo(() => {
    return staffList
      .filter((member) => {
        const matchesTab = member.status === activeTab
        const query = search.trim().toLowerCase()
        const matchesSearch =
          !query ||
          member.fullName.toLowerCase().includes(query) ||
          member.phone.toLowerCase().includes(query)
        const matchesArea =
          filterArea === 'ALL' ||
          (Array.isArray(member.areaIds) && member.areaIds.includes(filterArea))
        const matchesRank = filterRank === 'ALL' || member.rank === filterRank

        return matchesTab && matchesSearch && matchesArea && matchesRank
      })
      .sort((a, b) => {
        if (sortBy === 'INCOME_DESC') return b.income - a.income
        if (sortBy === 'TRIPS_DESC') return b.totalTrips - a.totalTrips
        if (sortBy === 'RATING_DESC') return b.averageRating - a.averageRating
        return 0
      })
  }, [staffList, activeTab, search, filterArea, filterRank, sortBy])

  const totalPages = Math.max(1, Math.ceil(visibleStaff.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedStaff = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return visibleStaff.slice(start, start + PAGE_SIZE)
  }, [visibleStaff, currentPage])

  const saveStaff = async (member: Staff, areaEdited: boolean) => {
    try {
      await saveAdminStaff(member, areaEdited)
      setStaffList(await getAdminStaffList(filterMonth))
      setEditingStaff(null)
      setIsModalOpen(false)
      toast.success(`Đã lưu cập nhật hồ sơ nhân viên "${member.fullName}".`)
    } catch (cause) {
      const msg =
        cause instanceof Error ? cause.message : 'Không thể lưu hồ sơ nhân viên.'
      toast.error(msg)
      throw cause
    }
  }

  const handleOpenNewModal = () => {
    navigate('/admin/candidates')
  }

  const handleOpenEditModal = (member: Staff) => {
    setEditingStaff(member)
    setIsModalOpen(true)
  }

  return (
    <div className="space-y-6">
      {provisionOpen && (
        <StaffProvisionDialog
          close={() => setProvisionOpen(false)}
          saved={() => {
            setLoading(true)
            setAttempt((x) => x + 1)
            toast.success('Đã cấp tài khoản nhân viên mới và gửi thông tin đăng nhập qua email.')
          }}
        />
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-sm text-red-800 shadow-2xs"
        >
          <span>{error}</span>
          <button
            type="button"
            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
            onClick={() => {
              setLoading(true)
              setAttempt((value) => value + 1)
            }}
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Top Header Section */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Quản trị nhân sự chính thức
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Quản lý nhân viên
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Quản lý trạng thái, cấp bậc lương, kỹ năng chuyên môn, vùng hoạt động, đánh giá KPI và thưởng nhân viên xuất sắc.
          </p>
        </div>

        {/* Grouped Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setProvisionOpen(true)}
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50"
          >
            Cấp tài khoản sau tuyển dụng trực tiếp
          </button>
          <button
            type="button"
            onClick={handleOpenNewModal}
            className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700"
          >
            + Cấp tài khoản từ ứng viên đã duyệt
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search Bar Container */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        {/* Row 1: Status Tabs & Search Input */}
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          {/* 3 Status Filter Tabs */}
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const count = staffList.filter((member) => member.status === tab.id).length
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
          <div className="w-full sm:w-72">
            <label className="relative block">
              <span className="sr-only">Tìm kiếm nhân viên</span>
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                placeholder="Tìm theo tên hoặc số điện thoại..."
              />
            </label>
          </div>
        </div>

        {/* Row 2: Advanced Filters (Thanh lọc nâng cao) */}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/80 p-3.5 text-xs">
          <span className="flex shrink-0 items-center gap-1.5 font-bold uppercase tracking-wider text-slate-600">
            <span>⚙️</span> Lọc & Sắp xếp KPI:
          </span>

          <div className="grid min-w-0 flex-1 grid-cols-2 items-center gap-2.5 sm:flex sm:flex-wrap">
            <select
              title="Ca theo tháng làm việc; thu nhập theo tháng quyết toán"
              aria-label="Kỳ thống kê"
              value={filterMonth}
              onChange={(e) => {
                setFilterMonth(e.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 shadow-2xs outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            >
              <option value="CURRENT">Tháng này</option>
              <option value="PREVIOUS">Thống kê lũy kế</option>
            </select>

            <select
              aria-label="Lọc theo khu vực hoạt động"
              value={filterArea}
              onChange={(e) => {
                setFilterArea(e.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 shadow-2xs outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">
                Tất cả khu vực ({availableAreas.length})
              </option>
              {availableAreas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo cấp bậc"
              value={filterRank}
              onChange={(e) => {
                setFilterRank(e.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 shadow-2xs outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            >
              <option value="ALL">Tất cả cấp bậc</option>
              <option value="PROFESSIONAL">Chuyên nghiệp</option>
              <option value="STANDARD">Tiêu chuẩn</option>
              <option value="INTERN">Thực tập sinh</option>
            </select>

            <select
              aria-label="Sắp xếp KPI"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 shadow-2xs outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            >
              <option value="DEFAULT">Sắp xếp: Mặc định</option>
              <option value="INCOME_DESC">Thu nhập giảm dần</option>
              <option value="TRIPS_DESC">Tổng chuyến giảm dần</option>
              <option value="RATING_DESC">Đánh giá giảm dần</option>
            </select>

            {(filterArea !== 'ALL' || filterRank !== 'ALL' || sortBy !== 'DEFAULT') && (
              <button
                type="button"
                onClick={() => {
                  setFilterArea('ALL')
                  setFilterRank('ALL')
                  setSortBy('DEFAULT')
                  setPage(1)
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                Đặt lại bộ lọc
              </button>
            )}
          </div>
        </div>

        {/* Staff Data Table or Skeleton */}
        {loading ? (
          <div role="status" aria-label="Đang tải nhân viên...">
            <span className="sr-only">Đang tải nhân viên...</span>
            <TableSkeleton rows={6} columns={6} />
          </div>
        ) : (
          <>
            <StaffTable
              accountOnly={false}
              staff={paginatedStaff}
              services={services}
              onEdit={handleOpenEditModal}
            />
            <AdminPagination
              page={currentPage}
              totalPages={totalPages}
              totalItems={visibleStaff.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </section>

      {/* Slide-over Profile/Edit Modal */}
      {isModalOpen && (
        <StaffModal
          period={filterMonth}
          accountOnly={false}
          key={editingStaff?.id ?? 'new-staff'}
          staff={editingStaff}
          services={services}
          onClose={() => setIsModalOpen(false)}
          onSave={saveStaff}
        />
      )}
    </div>
  )
}

