import { useEffect, useMemo, useState } from 'react'
import { catalogGet, type CatalogPage, type CatalogService } from '../../api/catalog'
import AdminPagination from '../../components/admin/AdminPagination'
import { CardSkeleton, TableSkeleton } from '../../components/admin/AdminSkeleton'
import { useAdminToast } from '../../components/admin/AdminToast'
import ConfirmDialog from '../../components/admin/ConfirmDialog'
import {
  candidateStatuses,
  type Candidate,
  type CandidateStatus,
} from '../../data/mockAdminCandidates'
import { NewCandidateForm } from '../../features/admin/candidates/CandidateForms'
import CandidateModal from '../../features/admin/candidates/CandidateModal'
import { useAdminRefresh } from '../../hooks/useAdminRefresh'
import {
  advanceCandidate,
  createCandidate,
  getAdminCandidates,
  provisionStaff,
  updateCandidateStatus,
} from '../../services/candidate.service'

type ViewMode = 'kanban' | 'archive'
type ArchiveFilter = 'ALL' | 'APPROVED' | 'REJECTED'

const PAGE_SIZE = 12

const columnStyles: Record<CandidateStatus, string> = {
  PENDING: 'border-slate-200 bg-slate-50',
  ONBOARDING: 'border-blue-200 bg-blue-50/50',
  TRAINING: 'border-indigo-200 bg-indigo-50/50',
  EVALUATION: 'border-orange-200 bg-orange-50/50',
}
const badgeStyles: Record<CandidateStatus, string> = {
  PENDING: 'bg-slate-200 text-slate-700',
  ONBOARDING: 'bg-blue-100 text-blue-700',
  TRAINING: 'bg-indigo-100 text-indigo-700',
  EVALUATION: 'bg-orange-100 text-orange-700',
}

function isCandidateRejected(candidate: Candidate): boolean {
  const raw = candidate.status as string
  return (
    raw === 'REJECTED' ||
    candidate.subStatus === 'REJECTED' ||
    candidate.subStatus === 'Đã từ chối'
  )
}

function isCandidateApproved(candidate: Candidate): boolean {
  const raw = candidate.status as string
  return (
    Boolean(candidate.staffId) ||
    raw === 'APPROVED' ||
    candidate.subStatus === 'APPROVED'
  )
}

function isCandidateArchived(candidate: Candidate): boolean {
  return isCandidateRejected(candidate) || isCandidateApproved(candidate)
}

export default function AdminCandidates() {
  const toast = useAdminToast()
  const [viewMode, setViewMode] = useState<ViewMode>('kanban')
  const [archiveFilter, setArchiveFilter] = useState<ArchiveFilter>('ALL')
  const [archivePage, setArchivePage] = useState(1)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null)
  const [rejectTarget, setRejectTarget] = useState<{
    candidate: Candidate
    initialNote?: string
  } | null>(null)
  const [isRejecting, setIsRejecting] = useState(false)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [services, setServices] = useState<CatalogService[]>([])
  const [catalogError, setCatalogError] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [catalogAttempt, setCatalogAttempt] = useState(0)

  useAdminRefresh(() => setAttempt((value) => value + 1))

  useEffect(() => {
    let active = true
    void getAdminCandidates()
      .then((data) => {
        if (active) {
          setCandidates(data)
          setError('')
        }
      })
      .catch((cause) => {
        if (active) setError(cause?.message || 'Không thể tải danh sách ứng viên.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attempt])

  const filteredCandidates = useMemo(() => {
    const query = search.trim().toLowerCase()
    return candidates.filter(
      (candidate) =>
        !query ||
        `${candidate.fullName} ${candidate.phone} ${candidate.email} ${candidate.area || ''}`
          .toLowerCase()
          .includes(query)
    )
  }, [candidates, search])

  const activeCandidatesCount = useMemo(
    () => candidates.filter((c) => !isCandidateArchived(c)).length,
    [candidates]
  )

  const archivedCandidates = useMemo(() => {
    return filteredCandidates.filter((c) => {
      if (!isCandidateArchived(c)) return false
      if (archiveFilter === 'APPROVED') return isCandidateApproved(c)
      if (archiveFilter === 'REJECTED') return isCandidateRejected(c)
      return true
    })
  }, [filteredCandidates, archiveFilter])

  const totalArchiveCount = useMemo(
    () => candidates.filter((c) => isCandidateArchived(c)).length,
    [candidates]
  )

  const totalArchivePages = Math.max(
    1,
    Math.ceil(archivedCandidates.length / PAGE_SIZE)
  )
  const currentArchivePage = Math.min(archivePage, totalArchivePages)
  const paginatedArchivedCandidates = useMemo(() => {
    const start = (currentArchivePage - 1) * PAGE_SIZE
    return archivedCandidates.slice(start, start + PAGE_SIZE)
  }, [archivedCandidates, currentArchivePage])

  const updateCandidate = async (draft: Candidate) => {
    if ((draft.status as string) === 'REJECTED') {
      setRejectTarget({ candidate: draft, initialNote: draft.note })
      return
    }
    try {
      const candidate = await advanceCandidate(draft)
      setCandidates((current) =>
        current.map((item) => (item.id === candidate.id ? candidate : item))
      )
      setSelectedCandidate((current) =>
        current && current.id === candidate.id ? candidate : current
      )
      toast.success(
        `Đã chuyển hồ sơ "${candidate.fullName}" sang giai đoạn kế tiếp.`
      )
    } catch (cause) {
      const msg =
        cause instanceof Error
          ? cause.message
          : 'Không thể cập nhật giai đoạn ứng viên.'
      toast.error(msg)
      throw cause
    }
  }

  const executeRejectCandidate = async (reason?: string) => {
    if (!rejectTarget || isRejecting) return
    const target = rejectTarget.candidate
    const finalNote = reason?.trim() || rejectTarget.initialNote || 'Hồ sơ không đạt yêu cầu'
    setIsRejecting(true)
    try {
      const updated = await updateCandidateStatus(target.id, 'REJECTED', finalNote)
      setCandidates((current) =>
        current.map((item) =>
          item.id === target.id
            ? {
                ...item,
                ...updated,
                status: 'REJECTED' as Candidate['status'],
                subStatus: 'Đã từ chối',
                note: finalNote,
              }
            : item
        )
      )
      setSelectedCandidate((current) =>
        current && current.id === target.id ? null : current
      )
      setRejectTarget(null)
      toast.info(`Đã từ chối hồ sơ ứng viên "${target.fullName}".`)
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : 'Không thể từ chối hồ sơ ứng viên.'
      )
    } finally {
      setIsRejecting(false)
    }
  }

  const addCandidate = async (draft: Candidate) => {
    try {
      const candidate = await createCandidate(draft)
      setCandidates((current) => [...current, candidate])
      setIsCreateOpen(false)
      toast.success(`Đã thêm hồ sơ ứng viên mới "${candidate.fullName}".`)
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : 'Không thể thêm ứng viên mới.'
      )
      throw cause
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      const result: CatalogService[] = []
      let page = 0
      let totalPages: number
      do {
        const data = await catalogGet<CatalogPage>(
          `/services?page=${page}&size=100`,
          controller.signal
        )
        result.push(...data.items)
        totalPages = data.totalPages
        page++
      } while (page < totalPages)
      if (!controller.signal.aborted) {
        setServices(result)
        setCatalogError('')
      }
    }
    void load().catch((cause) => {
      if (!controller.signal.aborted) setCatalogError(cause.message)
    })
    return () => controller.abort()
  }, [catalogAttempt])

  const createStaffAccount = async (rank: string, avatar: string) => {
    if (!selectedCandidate) return
    try {
      const saved = await provisionStaff(selectedCandidate.id, rank, avatar)
      await updateCandidateStatus(saved.id, 'APPROVED').catch(() => saved)
      setCandidates((current) =>
        current.map((item) =>
          item.id === saved.id
            ? {
                ...item,
                ...saved,
                status: 'APPROVED' as Candidate['status'],
                subStatus: 'APPROVED',
              }
            : item
        )
      )
      setSelectedCandidate(null)
      toast.success(
        `Đã duyệt và cấp tài khoản nhân viên cho "${selectedCandidate.fullName}".`
      )
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : 'Không thể cấp tài khoản nhân viên.'
      )
      throw cause
    }
  }

  return (
    <div className="space-y-6">
      {catalogError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{catalogError}</span>
          <button
            type="button"
            className="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
            onClick={() => setCatalogAttempt((value) => value + 1)}
          >
            Tải lại danh mục
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            className="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
            onClick={() => {
              setLoading(true)
              setAttempt((value) => value + 1)
            }}
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Tuyển dụng và đào tạo
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Quản lý ứng viên
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Theo dõi ứng viên qua bốn giai đoạn tuyển dụng chính và tra cứu lịch sử hồ sơ đã duyệt hoặc từ chối.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative">
            <span className="sr-only">Tìm kiếm ứng viên</span>
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setArchivePage(1)
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 sm:w-64"
              placeholder="Tìm theo tên, SĐT hoặc khu vực..."
            />
          </label>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-700"
          >
            + Thêm ứng viên mới
          </button>
        </div>
      </div>

      {/* View Mode Switcher Sub-tabs */}
      <nav
        aria-label="Chế độ xem ứng viên"
        className="flex gap-5 overflow-x-auto border-b border-slate-200 sm:gap-7"
      >
        <button
          type="button"
          onClick={() => setViewMode('kanban')}
          className={`relative inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 py-3 text-sm font-semibold transition ${
            viewMode === 'kanban'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <span>Bảng tuyển dụng (Kanban)</span>
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
              viewMode === 'kanban'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {activeCandidatesCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode('archive')
            setArchivePage(1)
          }}
          className={`relative inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 py-3 text-sm font-semibold transition ${
            viewMode === 'archive'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <span>Lịch sử lưu trữ (Đã cấp tài khoản / Đã từ chối)</span>
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
              viewMode === 'archive'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {totalArchiveCount}
          </span>
        </button>
      </nav>

      {/* VIEW 1: KANBAN BOARD */}
      {viewMode === 'kanban' && (
        <>
          {loading ? (
            <div role="status" aria-label="Đang tải ứng viên từ cơ sở dữ liệu...">
              <span className="sr-only">Đang tải ứng viên từ cơ sở dữ liệu...</span>
              <CardSkeleton count={4} columns={4} />
            </div>
          ) : (
            <div className="grid gap-5 xl:grid-cols-4">
              {candidateStatuses.map((status, index) => {
                const columnCandidates = filteredCandidates.filter((candidate) => {
                  if (isCandidateArchived(candidate)) return false
                  if (status.id === 'PENDING') {
                    return (
                      candidate.status === 'PENDING' ||
                      (candidate.status as string) === 'APPLIED'
                    )
                  }
                  return candidate.status === status.id
                })

                return (
                  <section
                    key={status.id}
                    className={`min-h-[420px] rounded-xl border p-4 ${columnStyles[status.id]}`}
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Giai đoạn {index + 1}
                        </p>
                        <h2 className="mt-1 text-base font-bold uppercase text-slate-900">
                          {status.label}
                        </h2>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${badgeStyles[status.id]}`}
                      >
                        {columnCandidates.length}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {columnCandidates.map((candidate) => (
                        <div
                          key={candidate.id}
                          onClick={() => setSelectedCandidate(candidate)}
                          className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
                        >
                          <div className="flex items-start gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                              {candidate.fullName
                                .split(' ')
                                .map((part) => part[0])
                                .slice(-2)
                                .join('')}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-slate-900">
                                {candidate.fullName}
                              </p>
                              <p className="mt-1 line-clamp-2 text-xs font-medium text-emerald-700">
                                {candidate.services.length > 0
                                  ? candidate.services.join(', ')
                                  : 'Chưa chọn dịch vụ'}
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span className="font-semibold text-slate-700">
                              {candidate.phone}
                            </span>
                            {candidate.area && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                                📍 {candidate.area}
                              </span>
                            )}
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                              {candidate.subStatus ||
                                (candidate.status === 'PENDING'
                                  ? 'Chờ duyệt'
                                  : candidate.status)}
                            </span>
                          </div>

                          <p className="mt-2 text-xs text-slate-400">
                            Đăng ký: {candidate.registeredAt || 'Vừa xong'}
                          </p>

                          {/* Quick stage transition action for Stage 1 */}
                          {status.id === 'PENDING' && (
                            <div
                              className="mt-3 flex gap-2 border-t border-slate-100 pt-2.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setRejectTarget({
                                    candidate,
                                    initialNote: candidate.note,
                                  })
                                }}
                                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-xs font-semibold text-red-600 transition hover:bg-red-100"
                              >
                                Từ chối
                              </button>
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation()
                                  await updateCandidate({
                                    ...candidate,
                                    status: 'ONBOARDING',
                                    subStatus: 'Đã duyệt hồ sơ',
                                  })
                                }}
                                className="flex-1 rounded-lg bg-emerald-600 py-2 text-center text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700"
                              >
                                ✓ Duyệt hồ sơ
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {columnCandidates.length === 0 && (
                      <p className="mt-4 rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500">
                        Chưa có ứng viên
                      </p>
                    )}
                  </section>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* VIEW 2: ARCHIVE HISTORY TABLE */}
      {viewMode === 'archive' && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: 'Tất cả hồ sơ lưu trữ' },
                  { id: 'APPROVED', label: 'Đã cấp tài khoản' },
                  { id: 'REJECTED', label: 'Đã từ chối' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setArchiveFilter(tab.id)
                    setArchivePage(1)
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    archiveFilter === tab.id
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs font-medium text-slate-500">
              {archivedCandidates.length} hồ sơ trong danh sách
            </span>
          </div>

          {loading ? (
            <TableSkeleton rows={6} columns={6} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3.5">Ứng viên</th>
                      <th className="whitespace-nowrap px-4 py-3.5">Khu vực / Nguồn</th>
                      <th className="px-4 py-3.5">Dịch vụ đăng ký</th>
                      <th className="whitespace-nowrap px-4 py-3.5">Kết quả xử lý</th>
                      <th className="px-4 py-3.5">Ghi chú / Lý do</th>
                      <th className="whitespace-nowrap px-4 py-3.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedArchivedCandidates.map((candidate) => {
                      const approved = isCandidateApproved(candidate)
                      return (
                        <tr
                          key={candidate.id}
                          className="transition hover:bg-slate-50/80"
                        >
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <p className="font-semibold text-slate-900">
                              {candidate.fullName}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {candidate.phone} • {candidate.email}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600">
                            <p className="font-medium text-slate-700">
                              {candidate.area || '—'}
                            </p>
                            <p className="mt-0.5 text-slate-400">
                              {candidate.source} • {candidate.registeredAt}
                            </p>
                          </td>
                          <td className="max-w-xs px-4 py-3.5 text-xs font-medium text-emerald-700">
                            {candidate.services.length > 0
                              ? candidate.services.join(', ')
                              : '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            {approved ? (
                              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                                Đã cấp tài khoản
                                {candidate.staffId ? ` (#${candidate.staffId})` : ''}
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
                                Đã từ chối
                              </span>
                            )}
                          </td>
                          <td className="max-w-xs px-4 py-3.5 text-xs text-slate-600">
                            <p className="line-clamp-2">
                              {candidate.note ||
                                candidate.trainingNotes ||
                                candidate.onboardingNote ||
                                '—'}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedCandidate(candidate)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              Xem hồ sơ
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                    {paginatedArchivedCandidates.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-10 text-center text-sm text-slate-500"
                        >
                          Chưa có hồ sơ ứng viên nào trong mục lưu trữ này.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <AdminPagination
                page={currentArchivePage}
                totalPages={totalArchivePages}
                totalItems={archivedCandidates.length}
                pageSize={PAGE_SIZE}
                onPageChange={setArchivePage}
              />
            </>
          )}
        </section>
      )}

      {selectedCandidate && (
        <CandidateModal
          candidate={selectedCandidate}
          onClose={() => setSelectedCandidate(null)}
          onUpdate={updateCandidate}
          onProvision={createStaffAccount}
          onReject={(note) =>
            setRejectTarget({
              candidate: selectedCandidate,
              initialNote: note,
            })
          }
        />
      )}

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title={
          rejectTarget
            ? `Từ chối hồ sơ ứng viên "${rejectTarget.candidate.fullName}"`
            : 'Từ chối hồ sơ ứng viên'
        }
        description="Hồ sơ ứng viên sẽ được chuyển sang trạng thái Đã từ chối và lưu vào Lịch sử lưu trữ."
        confirmLabel="Xác nhận từ chối"
        cancelLabel="Hủy bỏ"
        variant="danger"
        requireReason
        reasonLabel="Lý do từ chối hồ sơ"
        reasonPlaceholder="Nhập lý do từ chối ứng viên (ví dụ: Không đạt yêu cầu phỏng vấn, thiếu giấy tờ xác minh...)"
        initialReason={rejectTarget?.initialNote || ''}
        isLoading={isRejecting}
        onCancel={() => !isRejecting && setRejectTarget(null)}
        onConfirm={executeRejectCandidate}
      />

      {isCreateOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm"
            role="presentation"
            onMouseDown={(event) =>
              event.target === event.currentTarget && setIsCreateOpen(false)
            }
          />
          <section
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col bg-white shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-candidate-title"
          >
            <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-emerald-600">
                  Hồ sơ ban đầu
                </p>
                <h2
                  id="new-candidate-title"
                  className="mt-1 text-xl font-bold text-slate-950"
                >
                  Thêm ứng viên mới
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                aria-label="Đóng cửa sổ"
                className="flex h-9 w-9 items-center justify-center text-2xl text-slate-400 hover:bg-slate-200 hover:text-slate-900"
              >
                ×
              </button>
            </header>
            <NewCandidateForm
              services={services}
              onSave={addCandidate}
              onCancel={() => setIsCreateOpen(false)}
            />
          </section>
        </>
      )}
    </div>
  )
}

