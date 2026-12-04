import type { MenuItem } from '../types/models'

export type ModGroup = { name: string; required: boolean; multi: boolean; opts: { name: string; price: number }[] }

/**
 * Parses the POS modifier format (same as src/store.ts groupsOf):
 *   "Size*: Small 0, Medium 20"   * = required, + = multiple choice
 */
export function parseMods(mods: string): ModGroup[] {
  return (mods || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [head, rest = ''] = l.split(':')
      return {
        name: head.replace(/[*+]/g, '').trim(),
        required: head.includes('*'),
        multi: head.includes('+'),
        opts: rest
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean)
          .map((o) => {
            const m = o.match(/^(.*?)\s+(-?\d+)$/)
            return m ? { name: m[1], price: +m[2] } : { name: o, price: 0 }
          }),
      }
    })
    .filter((g) => g.name && g.opts.length)
}

export const categoriesOf = (items: MenuItem[]) =>
  [...new Set(items.map((i) => i.category.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b))

// Soft, deterministic tint per category for thumbnails (decorative; the name is always shown).
const TINTS = [
  ['rgba(96, 165, 250, 0.16)', '#bfdbfe'],
  ['rgba(251, 146, 60, 0.16)', '#fed7aa'],
  ['rgba(45, 212, 191, 0.16)', '#99f6e4'],
  ['rgba(251, 191, 36, 0.16)', '#fde68a'],
  ['rgba(244, 114, 182, 0.16)', '#fbcfe8'],
  ['rgba(167, 139, 250, 0.2)', '#ddd6fe'],
]
export function tintOf(category: string) {
  let h = 0
  for (const c of category) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const [bg, fg] = TINTS[h % TINTS.length]
  return { background: bg, color: fg }
}
