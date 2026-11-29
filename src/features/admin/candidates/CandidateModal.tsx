import type { Candidate, CandidateStatus } from '../../../data/mockAdminCandidates'
import { candidateStatuses } from '../../../data/mockAdminCandidates'
import { OnboardingForm, PendingForm, RankingForm, TrainingForm } from './CandidateForms'

type CandidateModalProps = {
  candidate: Candidate
  onClose: () => void
  onUpdate: (candidate: Candidate) => Promise<void>
  onProvision: (rank: string, avatar: string) => Promise<void>
  onReject?: (note?: string) => void | Promise<void>
}

const statusStyles: Record<CandidateStatus, string> = {
  PENDING: 'bg-slate-100 text-slate-700',
  ONBOARDING: 'bg-blue-100 text-blue-700',
  TRAINING: 'bg-indigo-100 text-indigo-700',
  EVALUATION: 'bg-orange-100 text-orange-700',
}

export default function CandidateModal({
  candidate,
  onClose,
  onUpdate,
  onProvision,
  onReject,
}: CandidateModalProps) {
  const rawStatus = candidate.status as string
  const isRejected =
    rawStatus === 'REJECTED' ||
    candidate.subStatus === 'REJECTED' ||
    candidate.subStatus === 'Đã từ chối'
  const isApproved =
    Boolean(candidate.staffId) ||
    rawStatus === 'APPROVED' ||
    candidate.subStatus === 'APPROVED'

  const statusLabel = isRejected
    ? 'Đã từ chối'
    : isApproved
      ? 'Đã cấp tài khoản'
      : candidateStatuses.find((status) => status.id === candidate.status)?.label ||
        rawStatus

  const badgeClass = isRejected
    ? 'bg-rose-100 text-rose-700'
    : isApproved
      ? 'bg-emerald-100 text-emerald-700'
      : statusStyles[candidate.status] || 'bg-slate-100 text-slate-700'

  const updateCandidate = (changes: Partial<Candidate>) =>
    onUpdate({ ...candidate, ...changes })

  return (
    <>
      <div
        className="fixed inset-0 z-40 h-screen w-screen bg-slate-900/50 backdrop-blur-sm"
        role="presentation"
        onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      />
      <section
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="candidate-modal-title"
      >
        <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-600">
              Hồ sơ ứng viên
            </p>
            <h2 id="candidate-modal-title" className="mt-1 text-xl font-bold text-slate-950">
              {candidate.fullName}
            </h2>
            <span
              className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${badgeClass}`}
            >
              {statusLabel}
              {candidate.subStatus && candidate.subStatus !== statusLabel ? (
                <>
                  <span className="mx-1">|</span>
                  {candidate.subStatus}
                </>
              ) : null}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="flex h-9 w-9 items-center justify-center rounded-full text-2xl leading-none text-slate-400 transition hover:bg-slate-200 hover:text-slate-900"
          >
            ×
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
            <section>
              <h3 className="mb-3 font-semibold text-slate-900">Xử lý nghiệp vụ</h3>
              {isRejected ? (
                <div
                  role="status"
                  className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-sm text-rose-800"
                >
                  <p className="font-bold">Hồ sơ ứng viên đã bị từ chối</p>
                  <p className="mt-1 text-xs text-rose-700">
                    Lý do / Ghi chú: {candidate.note || 'Không có ghi chú cụ thể'}
                  </p>
                </div>
              ) : isApproved ? (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
                >
                  Đã cấp tài khoản nhân viên{candidate.staffId ? ` #${candidate.staffId}` : ''}.{' '}
                  {candidate.credentialsEmailSent ? (
                    <>Đã gửi thông tin đăng nhập đến {candidate.email}.</>
                  ) : (
                    <>Đăng nhập bằng email {candidate.email}.</>
                  )}{' '}
                  Quản lý tài khoản tại trang Nhân viên.
                </div>
              ) : (
                <>
                  {candidate.status === 'PENDING' && (
                    <PendingForm
                      candidate={candidate}
                      onSave={updateCandidate}
                      onReject={onReject ? (note) => Promise.resolve(onReject(note)) : undefined}
                    />
                  )}
                  {candidate.status === 'ONBOARDING' && (
                    <OnboardingForm
                      onSave={updateCandidate}
                      onReject={onReject ? (note) => Promise.resolve(onReject(note)) : undefined}
                    />
                  )}
                  {candidate.status === 'TRAINING' && (
                    <TrainingForm
                      onSave={updateCandidate}
                      onReject={onReject ? (note) => Promise.resolve(onReject(note)) : undefined}
                    />
                  )}
                  {candidate.status === 'EVALUATION' && (
                    <RankingForm
                      candidate={candidate}
                      onProvision={onProvision}
                      onReject={onReject ? (note) => Promise.resolve(onReject(note)) : undefined}
                    />
                  )}
                </>
              )}
            </section>
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-semibold text-slate-900">Thông tin cá nhân</h3>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Email</dt>
                  <dd className="text-right font-semibold text-slate-900">{candidate.email}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Số điện thoại</dt>
                  <dd className="font-semibold text-slate-900">{candidate.phone}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Số CCCD</dt>
                  <dd className="font-semibold text-slate-900">{candidate.cccd}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Ngày sinh / Giới tính</dt>
                  <dd className="font-semibold text-slate-900">
                    {candidate.dateOfBirth
                      ? candidate.dateOfBirth.split('-').reverse().join('/')
                      : candidate.birthYear}{' '}
                    / {candidate.gender}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Khu vực</dt>
                  <dd className="font-semibold text-slate-900">{candidate.area}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Nguồn ứng viên</dt>
                  <dd className="font-semibold text-slate-900">{candidate.source}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Dịch vụ đăng ký</dt>
                  <dd className="max-w-[60%] text-right font-semibold text-slate-900">
                    {candidate.services.join(', ')}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
          <footer className="sticky bottom-0 flex justify-end border-t border-slate-200 bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Đóng
            </button>
          </footer>
        </div>
      </section>
    </>
  )
}

