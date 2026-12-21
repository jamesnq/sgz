import type { GlobalConfig } from 'payload'

import { hasRole } from '@/access/hasRoles'
import { managerGroup } from '@/utilities/constants'
import { revalidateSiteSettings } from './hooks/revalidateSiteSettings'

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Cài đặt giao diện & mùa vụ',
  access: {
    read: () => true,
    update: hasRole(['admin']),
  },
  admin: {
    group: managerGroup,
    description: 'Bật/tắt giao diện mùa vụ (Giáng Sinh) và thanh thông báo khuyến mãi toàn trang.',
  },
  fields: [
    {
      name: 'seasonalTheme',
      label: 'Chủ đề mùa vụ',
      type: 'select',
      defaultValue: 'none',
      required: true,
      options: [
        { label: 'Mặc định (Tắt)', value: 'none' },
        { label: 'Giáng Sinh (Midnight Frost & Crimson Gold)', value: 'christmas' },
      ],
    },
    {
      name: 'christmasOptions',
      label: 'Tùy chọn Giáng Sinh',
      type: 'group',
      admin: {
        condition: (data) => data?.seasonalTheme === 'christmas',
      },
      fields: [
        {
          name: 'enableSnow',
          label: 'Bật hiệu ứng tuyết rơi',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'snowIntensity',
          label: 'Mật độ tuyết',
          type: 'select',
          defaultValue: 'medium',
          options: [
            { label: 'Nhẹ', value: 'low' },
            { label: 'Vừa', value: 'medium' },
            { label: 'Dày', value: 'high' },
          ],
          admin: {
            condition: (_, siblingData) => Boolean(siblingData?.enableSnow),
          },
        },
        {
          name: 'logoSantaHat',
          label: 'Hiển thị mũ Noel trên logo',
          type: 'checkbox',
          defaultValue: true,
        },
      ],
    },
    {
      name: 'promoBanner',
      label: 'Thanh khuyến mãi đầu trang',
      type: 'group',
      fields: [
        {
          name: 'enabled',
          label: 'Hiển thị thanh khuyến mãi',
          type: 'checkbox',
          defaultValue: false,
        },
        {
          name: 'badge',
          label: 'Nhãn ngắn',
          type: 'text',
          defaultValue: 'XMAS SALE',
          admin: {
            condition: (_, siblingData) => Boolean(siblingData?.enabled),
          },
        },
        {
          name: 'message',
          label: 'Nội dung thông báo',
          type: 'text',
          admin: {
            description: 'Ngắn gọn dưới 90 ký tự để hiển thị đẹp trên điện thoại.',
            condition: (_, siblingData) => Boolean(siblingData?.enabled),
          },
        },
        {
          name: 'voucherCode',
          label: 'Mã giảm giá (copy 1 chạm)',
          type: 'text',
          admin: {
            condition: (_, siblingData) => Boolean(siblingData?.enabled),
          },
        },
        {
          name: 'ctaLabel',
          label: 'Nhãn nút liên kết',
          type: 'text',
          admin: {
            condition: (_, siblingData) => Boolean(siblingData?.enabled),
          },
        },
        {
          name: 'ctaHref',
          label: 'Đường dẫn nút liên kết',
          type: 'text',
          admin: {
            description: 'Ví dụ: /products',
            condition: (_, siblingData) => Boolean(siblingData?.enabled),
          },
        },
      ],
    },
  ],
  hooks: {
    afterChange: [revalidateSiteSettings],
  },
}
