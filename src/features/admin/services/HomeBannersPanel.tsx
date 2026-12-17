import { useState } from 'react'
import { catalogImageUrl } from '../../../api/catalog'
import {
  deleteAdminBanner,
  listAdminBanners,
  saveAdminBanner,
  toggleAdminBannerActive,
  type BannerLayout,
  type BannerTargetType,
  type BannerTheme,
  type HomeBanner,
} from '../../../api/catalog-artwork'
import { useAdminToast } from '../../../components/admin/AdminToast'
import ResourceStatus from '../../../components/admin/ResourceStatus'
import type { Service } from '../../../data/mockAdminServices'
import { useAdminResource } from '../../../hooks/useAdminResource'
import CatalogArtworkDialog from './CatalogArtworkDialog'
import { FULL_BANNER_SIZE, SPLIT_BANNER_SIZE } from './CatalogImageInput'

const themes: Record<
  BannerTheme,
  { label: string; background: string; heroOverlay: string; badge: string; badgeText: string; ctaText: string }
> = {
  RED: {
    label: 'Đỏ lễ hội (Noel / Tết / Sale)',
    background: 'linear-gradient(135deg, #991B1B, #065F46)',
    heroOverlay: 'linear-gradient(90deg, rgba(127,29,29,0.92) 0%, rgba(6,78,59,0.56) 58%, rgba(6,78,59,0.08) 100%)',
    badge: '#F59E0B',
    badgeText: '#450A0A',
    ctaText: '#991B1B',
  },
  GREEN: {
    label: 'Xanh lá CleanMaster',
    background: 'linear-gradient(135deg, #0D9488, #115E59)',
    heroOverlay: 'linear-gradient(90deg, rgba(6,78,59,0.90) 0%, rgba(13,148,136,0.50) 58%, rgba(15,23,42,0.08) 100%)',
    badge: '#10B981',
    badgeText: '#FFFFFF',
    ctaText: '#065F46',
  },
  BLUE: {
    label: 'Xanh dương',
    background: 'linear-gradient(135deg, #0284C7, #0369A1)',
    heroOverlay: 'linear-gradient(90deg, rgba(3,105,161,0.92) 0%, rgba(2,132,199,0.56) 58%, rgba(14,116,144,0.10) 100%)',
    badge: '#F59E0B',
    badgeText: '#FFFFFF',
    ctaText: '#0369A1',
  },
  ORANGE: {
    label: 'Cam nổi bật',
    background: 'linear-gradient(135deg, #C2410C, #9A3412)',
    heroOverlay: 'linear-gradient(90deg, rgba(154,52,18,0.92) 0%, rgba(194,65,12,0.56) 58%, rgba(217,119,6,0.10) 100%)',
    badge: '#F59E0B',
    badgeText: '#FFFFFF',
    ctaText: '#9A3412',
  },
  NAVY: {
    label: 'Xanh đậm',
    background: 'linear-gradient(135deg, #1E3A8A, #1E40AF)',
    heroOverlay: 'linear-gradient(90deg, rgba(4,120,87,0.88) 0%, rgba(30,64,175,0.52) 58%, rgba(15,23,42,0.10) 100%)',
    badge: '#047857',
    badgeText: '#FFFFFF',
    ctaText: '#1E3A8A',
  },
}

const targetLabels: Record<BannerTargetType, string> = {
  CATALOG: 'Danh sách dịch vụ',
  AI: 'Trợ lý AI',
  SERVICE: 'Dịch vụ cụ thể',
}

const isWideLayout = (layout: BannerLayout | undefined) => layout === 'FULL_IMAGE' || layout === 'HERO'

const input = 'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900'
const primary = 'rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50'
const outline = 'rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50'
const dangerOutline = 'rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50'

export default function HomeBannersPanel({ services }: { services: Service[] }) {
  const toast = useAdminToast()
  const resource = useAdminResource<HomeBanner[]>(listAdminBanners, [])
  const [draft, setDraft] = useState<HomeBanner | null>(null)
  const [originalLayout, setOriginalLayout] = useState<BannerLayout>()
  const [busyId, setBusyId] = useState<number | null>(null)

  const edit = (banner: HomeBanner) => {
    setDraft({ ...banner, targetType: banner.targetType || 'SERVICE' })
    setOriginalLayout(banner.layout)
  }

  const add = () => {
    setOriginalLayout(undefined)
    setDraft({
      id: 0,
      serviceId: null,
      targetType: 'CATALOG',
      title: '',
      badge: '',
      description: '',
      buttonLabel: 'Xem ưu đãi',
      theme: 'RED',
      layout: 'HERO',
      imageUrl: '',
      sortOrder: Math.min(9999, (resource.data.at(-1)?.sortOrder ?? 0) + 10),
      active: true,
    })
  }

  const handleToggleActive = async (banner: HomeBanner) => {
    setBusyId(banner.id)
    try {
      const next = !banner.active
      await toggleAdminBannerActive(banner.id, next)
      toast.success(next ? `Đã bật hiển thị banner "${banner.title}".` : `Đã ẩn banner "${banner.title}".`)
      resource.retry()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Chưa cập nhật được trạng thái banner.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (banner: HomeBanner) => {
    if (!window.confirm(`Xóa vĩnh viễn banner "${banner.title}"?`)) return
    setBusyId(banner.id)
    try {
      await deleteAdminBanner(banner.id)
      toast.success(`Đã xóa banner "${banner.title}".`)
      resource.retry()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Chưa xóa được banner.')
    } finally {
      setBusyId(null)
    }
  }

  const targetSummary = (banner: HomeBanner) => {
    const type = banner.targetType || 'SERVICE'
    if (type !== 'SERVICE') return targetLabels[type]
    return services.find((item) => Number(item.id) === banner.serviceId)?.name ?? `Dịch vụ #${banner.serviceId}`
  }

  const layoutRatioChanged = draft != null && originalLayout != null && isWideLayout(originalLayout) !== isWideLayout(draft.layout)

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-900">Banner quảng cáo trang chủ ứng dụng</h2>
          <p className="mt-1 text-sm text-slate-600">
            Quản lý toàn bộ banner sự kiện (Noel, Tết, khuyến mãi...) và banner dịch vụ. Xếp theo thứ tự từ nhỏ đến lớn.
          </p>
        </div>
        <button type="button" className={primary} onClick={add} disabled={resource.loading}>
          + Thêm banner mới
        </button>
      </div>

      <ResourceStatus {...resource} />

      {!resource.loading && !resource.error && resource.data.length === 0 && (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-600">
          Chưa có banner nào. Nhấn "Thêm banner mới" để tạo banner quảng cáo.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {resource.data.map((banner) => {
          const isBusy = busyId === banner.id
          return (
            <article
              key={banner.id}
              className={`min-w-0 rounded-xl border p-3 transition ${
                banner.active ? 'border-slate-200 bg-white' : 'border-slate-200/80 bg-slate-50/70 opacity-80'
              }`}
            >
              <BannerPreview banner={banner} image={catalogImageUrl(banner.imageUrl)} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-slate-900">{banner.title}</h3>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        banner.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {banner.active ? 'Đang bật' : 'Đang ẩn'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Thứ tự {banner.sortOrder} · {targetSummary(banner)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    className={outline}
                    disabled={isBusy}
                    onClick={() => void handleToggleActive(banner)}
                  >
                    {banner.active ? 'Ẩn' : 'Bật lại'}
                  </button>
                  <button type="button" className={outline} disabled={isBusy} onClick={() => edit(banner)}>
                    Chỉnh sửa
                  </button>
                  <button type="button" className={dangerOutline} disabled={isBusy} onClick={() => void handleDelete(banner)}>
                    Xóa
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {draft && (
        <CatalogArtworkDialog
          title={draft.id ? 'Chỉnh sửa banner quảng cáo' : 'Thêm banner quảng cáo'}
          size={isWideLayout(draft.layout) ? FULL_BANNER_SIZE : SPLIT_BANNER_SIZE}
          imageUrl={!layoutRatioChanged ? catalogImageUrl(draft.imageUrl) : ''}
          imageRequired={!draft.id || layoutRatioChanged}
          onClose={() => setDraft(null)}
          onSave={async (image) => {
            await saveAdminBanner(draft, image)
            toast.success(draft.id ? 'Đã cập nhật banner.' : 'Đã tạo banner mới.')
            setDraft(null)
            resource.retry()
          }}
          preview={(image) => <BannerPreview banner={draft} image={image} />}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold sm:col-span-2">
              Tiêu đề banner
              <input
                required
                maxLength={80}
                className={input}
                placeholder="VD: Giảm 30% đón Tết sạch bóng"
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </label>

            <label className="text-sm font-semibold">
              Bố cục hiển thị
              <select
                className={input}
                value={draft.layout}
                onChange={(event) => setDraft({ ...draft, layout: event.target.value as BannerLayout })}
              >
                <option value="HERO">Ảnh nền toàn khung + chữ bên trái (Khuyên dùng cho sự kiện)</option>
                <option value="SPLIT">Chữ bên trái + khung ảnh bên phải</option>
                <option value="FULL_IMAGE">Chỉ hiển thị ảnh phủ toàn thẻ</option>
              </select>
            </label>

            <label className="text-sm font-semibold">
              Khi khách bấm banner
              <select
                className={input}
                value={draft.targetType}
                onChange={(event) => {
                  const targetType = event.target.value as BannerTargetType
                  setDraft({
                    ...draft,
                    targetType,
                    serviceId:
                      targetType === 'SERVICE'
                        ? draft.serviceId ?? Number(services.find((item) => item.isActive)?.id ?? 0)
                        : null,
                  })
                }}
              >
                <option value="CATALOG">Mở danh sách tất cả dịch vụ</option>
                <option value="AI">Mở Trợ lý AI</option>
                <option value="SERVICE">Mở một dịch vụ cụ thể</option>
              </select>
            </label>

            {draft.targetType === 'SERVICE' && (
              <label className="text-sm font-semibold sm:col-span-2">
                Dịch vụ liên kết
                <select
                  required
                  className={input}
                  value={draft.serviceId || ''}
                  onChange={(event) => setDraft({ ...draft, serviceId: Number(event.target.value) })}
                >
                  <option value="">Chọn dịch vụ</option>
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name}
                      {service.isActive ? '' : ' (tạm dừng)'}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {draft.layout !== 'FULL_IMAGE' && (
              <>
                <label className="text-sm font-semibold">
                  Nhãn sự kiện / Ưu đãi
                  <input
                    maxLength={30}
                    className={input}
                    placeholder="VD: TẾT SUM VẦY 2027"
                    value={draft.badge}
                    onChange={(event) => setDraft({ ...draft, badge: event.target.value })}
                  />
                </label>
                <label className="text-sm font-semibold">
                  Chữ trên nút bấm
                  <input
                    maxLength={24}
                    className={input}
                    placeholder="VD: Săn ưu đãi ngay"
                    value={draft.buttonLabel}
                    onChange={(event) => setDraft({ ...draft, buttonLabel: event.target.value })}
                  />
                </label>
                <label className="text-sm font-semibold sm:col-span-2">
                  Mô tả ngắn
                  <textarea
                    rows={2}
                    maxLength={140}
                    className={input}
                    placeholder="VD: Nhập mã TET30 · Ưu đãi tổng vệ sinh nhà đón xuân"
                    value={draft.description}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                  />
                </label>
                <label className="text-sm font-semibold">
                  Tông màu nền
                  <select
                    className={input}
                    value={draft.theme}
                    onChange={(event) => setDraft({ ...draft, theme: event.target.value as BannerTheme })}
                  >
                    {Object.entries(themes).map(([key, theme]) => (
                      <option key={key} value={key}>
                        {theme.label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            <label className="text-sm font-semibold">
              Thứ tự hiển thị (nhỏ lên trước)
              <input
                required
                type="number"
                min={0}
                max={9999}
                className={input}
                value={draft.sortOrder}
                onChange={(event) => setDraft({ ...draft, sortOrder: event.target.valueAsNumber || 0 })}
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
            />
            Hiển thị trên ứng dụng khách hàng
          </label>

          {draft.active &&
            draft.targetType === 'SERVICE' &&
            !services.some((service) => Number(service.id) === draft.serviceId && service.isActive) && (
              <p className="text-sm text-amber-800">Banner chỉ hiện khi dịch vụ liên kết đang hoạt động.</p>
            )}
        </CatalogArtworkDialog>
      )}
    </div>
  )
}

function BannerPreview({ banner, image }: { banner: HomeBanner; image: string }) {
  const theme = themes[banner.theme] ?? themes.GREEN

  if (banner.layout === 'FULL_IMAGE') {
    return (
      <div className="aspect-[12/5] w-full max-w-[400px] overflow-hidden rounded-xl bg-slate-100">
        {image && <img src={image} alt={banner.title} className="h-full w-full object-cover" />}
      </div>
    )
  }

  if (banner.layout === 'HERO') {
    return (
      <div className="relative h-40 w-full max-w-[400px] overflow-hidden rounded-xl bg-slate-900 text-white">
        {image && <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div
          style={{ background: theme.heroOverlay }}
          className="relative flex h-full w-full flex-col justify-evenly p-4 pr-[36%]"
        >
          {banner.badge && (
            <span
              style={{ background: theme.badge, color: theme.badgeText }}
              className="max-w-full self-start truncate rounded-full px-2.5 py-0.5 text-[10px] font-bold"
            >
              {banner.badge}
            </span>
          )}
          <p className="line-clamp-2 text-sm font-extrabold leading-tight">{banner.title || 'Tiêu đề banner'}</p>
          {banner.description && <p className="line-clamp-2 text-[11px] leading-tight text-white/90">{banner.description}</p>}
          {banner.buttonLabel && (
            <span
              style={{ color: theme.ctaText }}
              className="max-w-full self-start truncate rounded-full bg-white px-3 py-1 text-[11px] font-bold"
            >
              {banner.buttonLabel} →
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div style={{ background: theme.background }} className="flex h-40 w-full max-w-[400px] gap-2 overflow-hidden rounded-xl p-4 text-white">
      <div className="flex min-w-0 flex-1 flex-col justify-evenly gap-1">
        {banner.badge && (
          <span
            style={{ background: theme.badge, color: theme.badgeText }}
            className="max-w-full self-start truncate rounded-full px-2 py-0.5 text-[10px] font-bold"
          >
            {banner.badge}
          </span>
        )}
        <p className="line-clamp-2 text-sm font-bold leading-tight">{banner.title || 'Tiêu đề banner'}</p>
        {banner.description && <p className="line-clamp-2 text-[11px] leading-tight text-white/90">{banner.description}</p>}
        {banner.buttonLabel && (
          <span className="max-w-full self-start truncate rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-900">
            {banner.buttonLabel} →
          </span>
        )}
      </div>
      <div className="aspect-[55/64] w-[110px] max-w-[40%] shrink-0 self-center overflow-hidden rounded-lg bg-white/10">
        {image && <img src={image} alt="" className="h-full w-full object-cover" />}
      </div>
    </div>
  )
}
