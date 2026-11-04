import type { LucideIcon } from 'lucide-react'
import {
  Monitor,
  Smartphone,
  UtensilsCrossed,
  Briefcase,
  Wrench,
  Music,
  Car,
  HeartPulse,
  Gamepad2,
  Shirt,
  BookOpen,
  Sparkles,
  Package,
} from 'lucide-react'

/**
 * Ánh xạ danh mục sang Icon tương ứng của Lucide (shadcn/ui). Thứ tự quan trọng: tên cụ thể xét trước tên chung
 * ("home-improvement" có chữ home, "personal-care" có chữ car), nên improve / health xét trước home / car,
 * và car phải là nguyên từ.
 */
export function getCategoryLucideIcon(nameOrSlug?: string): LucideIcon {
  if (!nameOrSlug) return Package
  const key = nameOrSlug.toLowerCase()

  if (key.includes('computer') || key.includes('laptop')) {
    return Monitor
  }
  if (key.includes('electronic') || key.includes('phone') || key.includes('device')) {
    return Smartphone
  }
  if (key.includes('improve') || key.includes('tool') || key.includes('repair') || key.includes('hardware')) {
    return Wrench
  }
  if (key.includes('health') || key.includes('beauty') || key.includes('care') || key.includes('medical') || key.includes('personal')) {
    return HeartPulse
  }
  if (key.includes('kitchen') || key.includes('home') || key.includes('cook') || key.includes('food')) {
    return UtensilsCrossed
  }
  if (key.includes('office') || key.includes('stationery') || key.includes('work')) {
    return Briefcase
  }
  if (key.includes('music') || key.includes('instrument') || key.includes('audio')) {
    return Music
  }
  if (/\bcar\b/.test(key.replace(/[-_&]/g, ' ')) || key.includes('motorbike') || key.includes('auto') || key.includes('vehicle')) {
    return Car
  }
  if (key.includes('toy') || key.includes('game') || key.includes('kid')) {
    return Gamepad2
  }
  if (key.includes('fashion') || key.includes('cloth') || key.includes('apparel') || key.includes('wear')) {
    return Shirt
  }
  if (key.includes('book') || key.includes('story') || key.includes('read')) {
    return BookOpen
  }
  if (key.includes('jewel') || key.includes('watch') || key.includes('luxury') || key.includes('gold')) {
    return Sparkles
  }

  return Package
}
