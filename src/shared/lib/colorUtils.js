/**
 * Utilities for parsing, validating, and rendering standard and custom colors
 * across Variant Studio and the storefront Product Detail page.
 */

export const NAMED_COLOR_HEX = {
  black: '#111827',
  'jet black': '#09090b',
  'matte black': '#1f2937',
  white: '#ffffff',
  'off white': '#f8f7f2',
  ivory: '#fffff0',
  cream: '#fffdd0',
  beige: '#d6c6b2',
  khaki: '#c3b091',
  tan: '#d2b48c',
  camel: '#c19a6b',
  brown: '#7c4700',
  chocolate: '#4e2a1e',
  coffee: '#6f4e37',
  maroon: '#800000',
  burgundy: '#800020',
  wine: '#722f37',
  crimson: '#dc143c',
  red: '#dc2626',
  cherry: '#990011',
  coral: '#ff7f50',
  salmon: '#fa8072',
  peach: '#ffcba4',
  pink: '#ec4899',
  'baby pink': '#f4c2c2',
  'hot pink': '#ff1493',
  rose: '#f43f5e',
  'rose gold': '#b76e79',
  magenta: '#d946ef',
  fuchsia: '#c026d3',
  purple: '#7c3aed',
  violet: '#8b5cf6',
  lavender: '#c4b5fd',
  lilac: '#c8a2c8',
  plum: '#6b21a8',
  indigo: '#4f46e5',
  navy: '#1e3a8a',
  'navy blue': '#1e3a8a',
  'midnight blue': '#191970',
  'royal blue': '#2563eb',
  blue: '#2563eb',
  'sky blue': '#38bdf8',
  'baby blue': '#89cff0',
  'ice blue': '#bae6fd',
  cyan: '#06b6d4',
  aqua: '#00ffff',
  turquoise: '#14b8a6',
  teal: '#0d9488',
  mint: '#6ee7b7',
  'mint green': '#6ee7b7',
  sage: '#9caf88',
  olive: '#6b7028',
  'olive green': '#556b2f',
  'forest green': '#14532d',
  'bottle green': '#064e3b',
  'dark green': '#166534',
  green: '#16a34a',
  emerald: '#10b981',
  lime: '#84cc16',
  yellow: '#eab308',
  mustard: '#d97706',
  lemon: '#fde047',
  gold: '#d4af37',
  golden: '#d4af37',
  champagne: '#f7e7ce',
  amber: '#f59e0b',
  orange: '#f97316',
  'burnt orange': '#cc5500',
  rust: '#b7410e',
  terracotta: '#c04000',
  copper: '#b87333',
  bronze: '#cd7f32',
  silver: '#cbd5e1',
  'space grey': '#4b5563',
  'space gray': '#4b5563',
  charcoal: '#374151',
  graphite: '#3f3f46',
  slate: '#64748b',
  grey: '#6b7280',
  gray: '#6b7280',
  'dark grey': '#4b5563',
  'light grey': '#d1d5db',
  ash: '#b2beb5',
  pearl: '#eae0c8'
}

export const PRESET_COLOR_SWATCHES = [
  { name: 'Black', hex: '#111827' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Off White', hex: '#f8f7f2' },
  { name: 'Red', hex: '#dc2626' },
  { name: 'Maroon', hex: '#800000' },
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Navy Blue', hex: '#1e3a8a' },
  { name: 'Sky Blue', hex: '#38bdf8' },
  { name: 'Green', hex: '#16a34a' },
  { name: 'Olive Green', hex: '#556b2f' },
  { name: 'Mint Green', hex: '#6ee7b7' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Mustard', hex: '#d97706' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Rose Gold', hex: '#b76e79' },
  { name: 'Purple', hex: '#7c3aed' },
  { name: 'Lavender', hex: '#c4b5fd' },
  { name: 'Brown', hex: '#7c4700' },
  { name: 'Beige', hex: '#d6c6b2' },
  { name: 'Grey', hex: '#6b7280' },
  { name: 'Silver', hex: '#cbd5e1' },
  { name: 'Gold', hex: '#d4af37' }
]

const COLOR_KEY_REGEX = /(^|[\s_-])(color|colour|finish|shade|tint|tone)([\s_-]|$)/i
const HEX_REGEX = /#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/

export const isColorAttributeName = (attrName) => {
  const s = String(attrName || '').trim()
  return Boolean(s && COLOR_KEY_REGEX.test(s))
}

const normalizeSingleHex = (hex) => {
  if (!hex) return ''
  let clean = hex.trim()
  if (!clean.startsWith('#')) clean = `#${clean}`
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    clean = `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`
  }
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : ''
}

const resolveNamedOrCssColor = (token) => {
  const low = String(token || '').trim().toLowerCase()
  if (!low) return ''
  if (NAMED_COLOR_HEX[low]) return NAMED_COLOR_HEX[low]

  // Match partial common color tokens e.g. "Metallic Blue", "Matte Crimson"
  const matchedEntry = Object.entries(NAMED_COLOR_HEX)
    .sort((a, b) => b[0].length - a[0].length)
    .find(([name]) => low.includes(name))
  if (matchedEntry) return matchedEntry[1]

  if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('color', low)) {
    return low
  }
  return ''
}

/**
 * Extracts display label and CSS swatch background from standard or custom color values.
 * Supports: "Red", "Navy Blue", "Sambalpuri Crimson (#B91C1C)", "#FF5733", "Red & Gold", "Multi Color"
 */
export const parseColorValue = (rawValue) => {
  const raw = String(rawValue || '').trim()
  if (!raw) {
    return { raw: '', label: '', hex: '#cbd5e1', cssBackground: '#cbd5e1', isMultiColor: false, hasExplicitHex: false }
  }

  const hexMatch = raw.match(HEX_REGEX)
  const explicitHex = hexMatch ? normalizeSingleHex(hexMatch[0]) : ''

  // Clean display label by stripping trailing (#HEX) or | #HEX or standalone hex prefix
  let label = raw
    .replace(/\s*\(#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\)\s*/g, ' ')
    .replace(/\s*\|\s*#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\s*/g, ' ')
    .trim()
  if (!label) label = explicitHex || raw

  const low = label.toLowerCase()
  if (/multi\s*-?\s*colou?r|rainbow|assorted/i.test(low)) {
    return {
      raw,
      label,
      hex: '#ec4899',
      cssBackground: 'conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ef4444)',
      isMultiColor: true,
      hasExplicitHex: false
    }
  }

  if (explicitHex) {
    return {
      raw,
      label,
      hex: explicitHex,
      cssBackground: explicitHex,
      isMultiColor: false,
      hasExplicitHex: true
    }
  }

  // Dual-tone colors e.g. "Red & Gold", "Black / White", "Blue-Silver"
  const dualParts = label.split(/\s*(?:&|\/|\+)\s*/).map(s => s.trim()).filter(Boolean)
  if (dualParts.length === 2) {
    const c1 = resolveNamedOrCssColor(dualParts[0])
    const c2 = resolveNamedOrCssColor(dualParts[1])
    if (c1 && c2) {
      return {
        raw,
        label,
        hex: c1,
        cssBackground: `linear-gradient(135deg, ${c1} 50%, ${c2} 50%)`,
        isMultiColor: true,
        hasExplicitHex: false
      }
    }
  }

  const resolved = resolveNamedOrCssColor(label)
  return {
    raw,
    label,
    hex: resolved || '#cbd5e1',
    cssBackground: resolved || 'linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 100%)',
    isMultiColor: false,
    hasExplicitHex: false
  }
}

export const formatColorDisplayName = (rawValue) => {
  return parseColorValue(rawValue).label
}

export const formatColorWithHex = (name, hex) => {
  const cleanName = String(name || '').trim()
  const normHex = normalizeSingleHex(hex)
  if (!cleanName && normHex) return normHex
  if (!cleanName) return ''
  if (!normHex) return cleanName

  const cleanLabel = formatColorDisplayName(cleanName)
  // Avoid redundant (#HEX) if standard named color already resolves cleanly to the same hex
  const known = NAMED_COLOR_HEX[cleanLabel.toLowerCase()]
  if (known && known.toUpperCase() === normHex) {
    return cleanLabel
  }
  return `${cleanLabel} (${normHex})`
}
