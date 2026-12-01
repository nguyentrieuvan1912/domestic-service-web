import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getAdminReviews, saveAdminReview } from '../../api/operations'
import AdminPagination from '../../components/admin/AdminPagination'
import { TableSkeleton } from '../../components/admin/AdminSkeleton'
import { useAdminToast } from '../../components/admin/AdminToast'
import AdminWorkBadge from '../../components/admin/AdminWorkBadge'
import CommunityModerationPanel from '../../components/admin/CommunityModerationPanel'
import ResourceStatus from '../../components/admin/ResourceStatus'
import SupportRequestsPanel from '../../components/admin/SupportRequestsPanel'
import type { Review } from '../../data/mockAdminReviews'
import ReviewModal from '../../features/admin/reviews/ReviewModal'
import ReviewTable from '../../features/admin/reviews/ReviewTable'
import { useAdminResource } from '../../hooks/useAdminResource'

type ReviewSection = 'reviews' | 'support' | 'community'
type FilterTab = 'ALL' | 'POSITIVE' | 'NEEDS_ACTION' | 'HIDDEN'

const PAGE_SIZE = 12

const filterTabs: { id: FilterTab; label: string }[] = [
  { id: 'ALL', label: 'Tất cả đánh giá' },
  { id: 'POSITIVE', label: 'Tích cực (4-5★)' },
  { id: 'NEEDS_ACTION', label: 'Cần xử lý (1-3★)' },
  { id: 'HIDDEN', label: 'Bị ẩn / Vi phạm' },
]

function resolveSectionFromHash(hash: string): ReviewSection {
  if (hash === '#support-requests') return 'support'
  if (hash === '#community-posts' || hash === '#community-reports') return 'community'
  return 'reviews'
}

export default function AdminReviews() {
  const toast = useAdminToast()
  const location = useLocation()
  const navigate = useNavigate()

  const [section, setSection] = useState<ReviewSection>(() =>
    resolveSectionFromHash(location.hash)
  )
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL')
  const resource = useAdminResource(getAdminReviews, [] as Review[])
  const { data: reviews, setData: setReviews } = resource
  const [selectedReview, setSelectedReview] = useState<Review | null>(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  // Đồng bộ sub-tab khi điều hướng qua URL #hash (từ AdminInbox hoặc liên kết)
  useEffect(() => {
    if (!location.hash) return
    const nextSection = resolveSectionFromHash(location.hash)
    setSection(nextSection)

    const targetId = location.hash.slice(1)
    const timer = window.setTimeout(() => {
      const el = document.getElementById(targetId)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }, 80)
    return () => window.clearTimeout(timer)
  }, [location.hash])

  const handleSelectSection = (next: ReviewSection) => {
    setSection(next)
    const hashMap: Record<ReviewSection, string> = {
      reviews: '#service-reviews',
      support: '#support-requests',
      community: '#community-posts',
    }
    navigate({ pathname: location.pathname, hash: hashMap[next] }, { replace: true })
  }

  const filteredReviews = useMemo(() => {
    return reviews.filter((item) => {
      let matchesTab = true
      if (activeTab === 'POSITIVE') {
        matchesTab = item.rating >= 4 && item.status !== 'HIDDEN'
      } else if (activeTab === 'NEEDS_ACTION') {
        matchesTab = item.rating <= 3 || item.status === 'RESOLVED'
      } else if (activeTab === 'HIDDEN') {
        matchesTab = item.status === 'HIDDEN'
      }

      const query = search.trim().toLowerCase()
      const matchesSearch =
        !query ||
        item.bookingId.toLowerCase().includes(query) ||
        item.customerName.toLowerCase().includes(query) ||
        item.staffName.toLowerCase().includes(query) ||
        item.content.toLowerCase().includes(query)

      return matchesTab && matchesSearch
    })
  }, [reviews, activeTab, search])

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedReviews = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredReviews.slice(start, start + PAGE_SIZE)
  }, [filteredReviews, currentPage])

  const handleSaveReview = async (updated: Review) => {
    try {
      await saveAdminReview(updated)
      const savedData = await getAdminReviews()
      setReviews(savedData)
      setSelectedReview(null)
      toast.success(`Đã cập nhật đánh giá của đơn #${updated.bookingId}.`)
    } catch (cause) {
      const msg =
        cause instanceof Error ? cause.message : 'Không thể lưu cập nhật đánh giá.'
      toast.error(msg)
      throw cause
    }
  }

  const getTabCount = (tabId: FilterTab): number => {
    if (tabId === 'ALL') return reviews.length
    if (tabId === 'POSITIVE')
      return reviews.filter((r) => r.rating >= 4 && r.status !== 'HIDDEN').length
    if (tabId === 'NEEDS_ACTION')
      return reviews.filter((r) => r.rating <= 3 || r.status === 'RESOLVED').length
    if (tabId === 'HIDDEN')
      return reviews.filter((r) => r.status === 'HIDDEN').length
    return 0
  }

  const needsActionCount = getTabCount('NEEDS_ACTION')

  return (
    <div className="space-y-6">
      {/* Top Header Section */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Quản trị Chất lượng & Chăm sóc khách hàng
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Quản lý đánh giá & Hỗ trợ
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Theo dõi ý kiến phản hồi dịch vụ, tiếp nhận yêu cầu hỗ trợ khách hàng và kiểm duyệt thảo luận cộng đồng.
          </p>
        </div>
      </div>

      {/* Horizontal Sub-tabs Navigation (border-b-2 style like Transactions) */}
      <nav
        aria-label="Các phân mục Đánh giá và Hỗ trợ"
        className="flex gap-5 overflow-x-auto border-b border-slate-200 sm:gap-7"
      >
        <button
          type="button"
          aria-current={section === 'reviews' ? 'page' : undefined}
          onClick={() => handleSelectSection('reviews')}
          className={`relative inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 py-3.5 text-sm font-semibold transition ${
            section === 'reviews'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <span>Đánh giá dịch vụ</span>
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
              section === 'reviews'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {reviews.length}
          </span>
          {needsActionCount > 0 && (
            <span
              title={`${needsActionCount} đánh giá cần chú ý (1-3 sao)`}
              className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800"
            >
              {needsActionCount} lưu ý
            </span>
          )}
          <AdminWorkBadge target="/admin/reviews#service-reviews" />
        </button>

        <button
          type="button"
          aria-current={section === 'support' ? 'page' : undefined}
          onClick={() => handleSelectSection('support')}
          className={`relative inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 py-3.5 text-sm font-semibold transition ${
            section === 'support'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <span>Yêu cầu hỗ trợ</span>
          <AdminWorkBadge target="/admin/reviews#support-requests" />
        </button>

        <button
          type="button"
          aria-current={section === 'community' ? 'page' : undefined}
          onClick={() => handleSelectSection('community')}
          className={`relative inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 py-3.5 text-sm font-semibold transition ${
            section === 'community'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <span>Kiểm duyệt cộng đồng</span>
          <AdminWorkBadge target="/admin/reviews#community-posts" />
          <AdminWorkBadge target="/admin/reviews#community-reports" />
        </button>
      </nav>

      {/* SUB-TAB 1: Đánh giá dịch vụ */}
      {section === 'reviews' && (
        <div className="space-y-4">
          {resource.error && <ResourceStatus {...resource} />}

          <section
            id="service-reviews"
            className="scroll-mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
          >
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
                  <span className="sr-only">Tìm kiếm đánh giá</span>
                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(1)
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                    placeholder="Tìm theo Mã đơn (BK-xxx), Tên Khách/Staff..."
                  />
                </label>
              </div>
            </div>

            {/* Review Table or Skeleton */}
            {resource.loading ? (
              <div role="status" aria-label="Đang tải dữ liệu...">
                <span className="sr-only">Đang tải dữ liệu...</span>
                <TableSkeleton rows={6} columns={6} />
              </div>
            ) : (
              <>
                <ReviewTable
                  reviews={paginatedReviews}
                  onSelectReview={(rev) => setSelectedReview(rev)}
                />
                <AdminPagination
                  page={currentPage}
                  totalPages={totalPages}
                  totalItems={filteredReviews.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                />
              </>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB 2: Yêu cầu hỗ trợ */}
      {section === 'support' && (
        <div id="support-requests" className="scroll-mt-6">
          <SupportRequestsPanel />
        </div>
      )}

      {/* SUB-TAB 3: Kiểm duyệt cộng đồng */}
      {section === 'community' && (
        <div id="community-posts" className="scroll-mt-6">
          <CommunityModerationPanel />
        </div>
      )}

      {/* Detail & Edit Modal */}
      {selectedReview && (
        <ReviewModal
          review={selectedReview}
          onClose={() => setSelectedReview(null)}
          onSaveReview={handleSaveReview}
        />
      )}
    </div>
  )
}

