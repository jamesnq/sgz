import { Handshake, HelpCircle, Info, Mail, Scale, ShieldCheck, type LucideIcon } from 'lucide-react'

export interface InfoNavLink {
  name: string
  Icon: LucideIcon
  href: string
}

export const infoLinks: InfoNavLink[] = [
  {
    name: 'Giới thiệu',
    Icon: Info,
    href: '/info/about',
  },
  {
    name: 'Bảo hành & Hoàn tiền',
    Icon: ShieldCheck,
    href: '/info/warranty',
  },
  {
    name: 'Câu hỏi thường gặp',
    Icon: HelpCircle,
    href: '/info/faq',
  },
  {
    name: 'Liên hệ & Hỗ trợ',
    Icon: Mail,
    href: '/info/contact',
  },
  {
    name: 'Chính sách bảo mật',
    Icon: Scale,
    href: '/info/privacy',
  },
  {
    name: 'Điều khoản dịch vụ',
    Icon: Handshake,
    href: '/info/terms',
  },
]
