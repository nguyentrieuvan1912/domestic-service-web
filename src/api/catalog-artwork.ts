import { adminRequest } from './operations'

export type BannerLayout = 'HERO' | 'SPLIT' | 'FULL_IMAGE'
export type BannerTheme = 'RED' | 'GREEN' | 'BLUE' | 'ORANGE' | 'NAVY'
export type BannerTargetType = 'SERVICE' | 'CATALOG' | 'AI'

export type HomeBanner = {
  id: number
  serviceId: number | null
  targetType: BannerTargetType
  title: string
  badge: string
  description: string
  buttonLabel: string
  theme: BannerTheme
  layout: BannerLayout
  imageUrl: string
  sortOrder: number
  active: boolean
}

export const listAdminBanners = () => adminRequest<HomeBanner[]>('catalog', '/admin/home-banners')

export const saveAdminBanner = (banner: HomeBanner, imageData: string) => {
  const { id, serviceId, targetType, title, badge, description, buttonLabel, theme, layout, sortOrder, active } = banner
  return adminRequest<{ id: number }>(
    'catalog',
    '/admin/home-banners' + (id ? '/' + id : ''),
    id ? 'PUT' : 'POST',
    {
      serviceId: targetType === 'SERVICE' ? serviceId : null,
      targetType,
      title,
      badge,
      description,
      buttonLabel,
      theme,
      layout,
      sortOrder,
      active,
      imageData,
    }
  )
}

export const toggleAdminBannerActive = (id: number, active: boolean) =>
  adminRequest<void>('catalog', `/admin/home-banners/${id}/active`, 'PATCH', { active })

export const deleteAdminBanner = (id: number) =>
  adminRequest<void>('catalog', `/admin/home-banners/${id}`, 'DELETE')

export const saveServiceImage = (id: string, imageData: string) =>
  adminRequest<{ imageUrl: string }>('catalog', '/admin/services/' + id + '/image', 'PUT', { imageData })
