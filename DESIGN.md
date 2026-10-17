---
name: Nexus Marketplace
colors:
  surface: '#f9f9f9'
  surface-dim: '#dadada'
  surface-bright: '#f9f9f9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f3'
  surface-container: '#eeeeee'
  surface-container-high: '#e8e8e8'
  surface-container-highest: '#e2e2e2'
  on-surface: '#1a1c1c'
  on-surface-variant: '#594238'
  inverse-surface: '#2f3131'
  inverse-on-surface: '#f1f1f1'
  outline: '#8c7166'
  outline-variant: '#e0c0b3'
  surface-tint: '#a33e00'
  primary: '#a33e00'
  on-primary: '#ffffff'
  primary-container: '#f26a21'
  on-primary-container: '#511b00'
  inverse-primary: '#ffb596'
  secondary: '#ac3400'
  on-secondary: '#ffffff'
  secondary-container: '#fd6b36'
  on-secondary-container: '#5d1900'
  tertiary: '#006492'
  on-tertiary: '#ffffff'
  tertiary-container: '#009ce1'
  on-tertiary-container: '#002f48'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdbcd'
  primary-fixed-dim: '#ffb596'
  on-primary-fixed: '#360f00'
  on-primary-fixed-variant: '#7c2e00'
  secondary-fixed: '#ffdbd0'
  secondary-fixed-dim: '#ffb59d'
  on-secondary-fixed: '#390c00'
  on-secondary-fixed-variant: '#832600'
  tertiary-fixed: '#cae6ff'
  tertiary-fixed-dim: '#8ccdff'
  on-tertiary-fixed: '#001e2f'
  on-tertiary-fixed-variant: '#004b6f'
  background: '#f9f9f9'
  on-background: '#1a1c1c'
  surface-variant: '#e2e2e2'
  brand-orange: '#F26A21'
  action-orange: '#C2410C'
  price-red: '#DC2626'
  auction-amber: '#F59E0B'
  auction-amber-text: '#1F2937'
  auction-amber-alt: '#B45309'
  surface-bg: '#FFFFFF'
  canvas-bg: '#F5F5F5'
  border-color: '#E5E7EB'
  text-primary: '#111827'
  text-secondary: '#6B7280'
  success: '#16A34A'
  warning: '#F59E0B'
  danger: '#DC2626'
  staff-sidebar: '#1F2937'
typography:
  headline-hero:
    fontFamily: Inter
    fontSize: 60px
    fontWeight: '700'
    lineHeight: '1.15'
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 28px
  body:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-semibold:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  table:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 8px
  margin: 16px
  space-xs: 4px
  space-sm: 8px
  space-md: 12px
  space-lg: 16px
  space-xl: 24px
---

# Nexus Design System

## Overview
Flat, high-density marketplace UI for a Vietnamese eCommerce + live auction platform. Fast to scan, trustworthy, action-first. No gradients, no glassmorphism, no large shadows, no lorem ipsum.

## Colors
- Brand orange: #F26A21 (large fills: header, badges, banners)
- Action orange (buttons, small orange text): #C2410C, white text on buttons
- Price and discount red: #DC2626
- Auction countdown amber: #F59E0B as a filled chip with dark text #1F2937; on white use #B45309 text
- Page background: #F5F5F5; surfaces: #FFFFFF; borders: #E5E7EB
- Text primary #111827; secondary #6B7280
- Success #16A34A; Warning #F59E0B; Danger #DC2626
- Staff sidebar: #1F2937 with orange active item

## Typography
Inter throughout. Body 14px; table text 13px; section titles 20px bold; page titles 24px bold; hero headline 60px bold with line-height 1.15 (Vietnamese diacritics must not clip). Price text semi-bold.

## Shape and Spacing
Corner radius 4px everywhere. 1px borders. 8px spacing grid (gutters 8px, card padding 12px). Shadows: none, or a single 1px-subtle shadow on dropdowns only.

## Components
- Product card: 1:1 image, title max 2 lines with ellipsis, red price, struck-through old price, "-30%" badge, star rating, "2.3k sold", "Free shipping" tag. Equal height per row.
- Auction card: same size as product card; red LIVE dot, amber countdown chip, current bid, bidder count, "Place bid" button.
- Buttons: primary filled #C2410C; secondary outlined; 36-40px high; disabled state at 40% opacity.
- Status pills: small, rounded, color by status.
- Tables (staff): zebra rows, sticky header, 13px text, filters above, pagination below.
- Inputs: 40px high, 1px border, red border and message on error.

## Motion
Hover and fade transitions 150-200ms only. Countdown updates digits without animation. Respect reduced motion.

## Do
Use realistic Vietnamese product names and VND prices (1.290.000₫). Keep product photos on plain white. Keep dense but aligned layouts.

## Don't
No gradients, no glass effects, no large shadows, no centered-everything layouts, no purple/blue AI-style palettes, no placeholder text.