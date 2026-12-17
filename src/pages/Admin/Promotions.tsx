import { useMemo, useState } from 'react'
import { getAdminCatalog, getAdminPromotions, saveAdminPromotion } from '../../api/operations'
import AdminPagination from '../../components/admin/AdminPagination'
import { TableSkeleton } from '../../components/admin/AdminSkeleton'
import { useAdminToast } from '../../components/admin/AdminToast'
import ResourceStatus from '../../components/admin/ResourceStatus'
import type { Promotion } from '../../data/mockAdminPromotions'
import PromotionModal from '../../features/admin/promotions/PromotionModal'
import PromotionTable from '../../features/admin/promotions/PromotionTable'
import HomeBannersPanel from '../../features/admin/services/HomeBannersPanel'
import { useAdminResource } from '../../hooks/useAdminResource'

type SectionTab = 'vouchers' | 'banners'
type FilterTab = 'ALL' | 'ACTIVE' | 'SCHEDULED' | 'EXPIRED_DISABLED'

const PAGE_SIZE = 12

const filterTabs: { id: FilterTab; label: string }[] = [
  { id: 'ALL', label: 'Tất cả chương trình' },
  { id: 'ACTIVE', label: 'Đang diễn ra' },
  { id: 'SCHEDULED', label: 'Sắp diễn ra' },
  { id: 'EXPIRED_DISABLED', label: 'Hết hạn / Đã tắt' },
]

export default function AdminPromotions() {
  const toast = useAdminToast()
  const [section, setSection] = useState<SectionTab>('vouchers')
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL')
  const resource = useAdminResource(getAdminPromotions, [] as Promotion[])
  const catalogResource = useAdminResource(getAdminCatalog, {
    categories: [],
    services: [],
    packages: [],
    addOns: [],
  })
  const { data: promotions, setData: setPromotions } = resource
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const filteredPromotions = useMemo(() => {
    return promotions.filter((item) => {
      let matchesTab = true
      if (activeTab === 'ACTIVE') {
        matchesTab = item.status === 'ACTIVE'
      } else if (activeTab === 'SCHEDULED') {
        matchesTab = item.status === 'SCHEDULED'
      } else if (activeTab === 'EXPIRED_DISABLED') {
        matchesTab = item.status === 'EXPIRED' || item.status === 'DISABLED'
      }

      const query = search.trim().toLowerCase()
      const matchesSearch =
        !query ||
        (item.code ?? '').toLowerCase().includes(query) ||
        (item.description ?? '').toLowerCase().includes(query)

      return matchesTab && matchesSearch
    })
  }, [promotions, activeTab, search])

  const totalPages = Math.max(1, Math.ceil(filteredPromotions.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedPromotions = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredPromotions.slice(start, start + PAGE_SIZE)
  }, [filteredPromotions, currentPage])

  const handleSavePromotion = async (saved: Promotion) => {
    try {
      await saveAdminPromotion(saved)
      const savedData = await getAdminPromotions()
      setPromotions(savedData)
      setIsModalOpen(false)
      setEditingPromotion(null)
      toast.success(`Đã lưu chương trình khuyến mãi "${saved.code}".`)
    } catch (cause) {
      const msg =
        cause instanceof Error ? cause.message : 'Không thể lưu chương trình khuyến mãi.'
      toast.error(msg)
      throw cause
    }
  }

  const handleOpenNewModal = () => {
    setEditingPromotion(null)
    setIsModalOpen(true)
  }

  const handleOpenEditModal = (promotion: Promotion) => {
    setEditingPromotion(promotion)
    setIsModalOpen(true)
  }

  const getTabCount = (tabId: FilterTab): number => {
    if (tabId === 'ALL') return promotions.length
    if (tabId === 'ACTIVE')
      return promotions.filter((p) => p.status === 'ACTIVE').length
    if (tabId === 'SCHEDULED')
      return promotions.filter((p) => p.status === 'SCHEDULED').length
    if (tabId === 'EXPIRED_DISABLED')
      return promotions.filter(
        (p) => p.status === 'EXPIRED' || p.status === 'DISABLED'
      ).length
    return 0
  }

  return (
    <div className="space-y-6">
      {resource.error && <ResourceStatus {...resource} />}

      {/* Top Header Section */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Quản trị Tiếp thị & Chiêu thị
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Quản lý khuyến mãi & Banner
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Tạo mã voucher giảm giá và quản lý banner quảng cáo theo mùa sự kiện hiển thị trên ứng dụng.
          </p>
        </div>
        {section === 'vouchers' && (
          <div>
            <button
              type="button"
              onClick={handleOpenNewModal}
              className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-700"
            >
              + Tạo mã khuyến mãi
            </button>
          </div>
        )}
      </div>

      {/* Primary Section Switcher: Vouchers vs Promotional Banners */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
        <button
          type="button"
          onClick={() => setSection('vouchers')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            section === 'vouchers'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          Mã giảm giá ({promotions.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('banners')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            section === 'banners'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          Banner quảng cáo
        </button>
      </div>

      {section === 'banners' ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <HomeBannersPanel services={catalogResource.data.services} />
        </section>
      ) : (
        /* Filter Tabs & Search Container */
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
              <span className="sr-only">Tìm kiếm mã khuyến mãi</span>
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                placeholder="Tìm theo Mã code hoặc Mô tả..."
              />
            </label>
          </div>
        </div>

        {/* Promotion Table or Skeleton */}
        {resource.loading ? (
          <div role="status" aria-label="Đang tải dữ liệu...">
            <span className="sr-only">Đang tải dữ liệu...</span>
            <TableSkeleton rows={6} columns={6} />
          </div>
        ) : (
          <>
            <PromotionTable
              promotions={paginatedPromotions}
              onEditPromotion={handleOpenEditModal}
            />
            <AdminPagination
              page={currentPage}
              totalPages={totalPages}
              totalItems={filteredPromotions.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </section>
      )}

      {/* Slide-over Modal */}
      {isModalOpen && (
        <PromotionModal
          key={editingPromotion?.id ?? 'new-promo'}
          promotion={editingPromotion}
          onClose={() => setIsModalOpen(false)}
          onSavePromotion={handleSavePromotion}
        />
      )}
    </div>
  )
}

