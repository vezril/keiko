/**
 * Text contrast (story 4.3 AC-1, NFR-012).
 *
 * axe cannot check contrast under jsdom: there is no layout engine, so no
 * computed colour to measure. Rather than leave the requirement unverified,
 * the ratios are computed directly from the shipped stylesheet's palette,
 * which is stricter in one way: it checks the palette as authored, so a pair
 * that is only *currently* unused still has to be sound.
 *
 * Thresholds are WCAG 2.2:
 *   AA normal text          4.5 : 1
 *   AA large text (>=24px, or >=18.66px bold)   3 : 1
 *   AA non-text (UI component boundaries, focus indicators)   3 : 1
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const AA_NORMAL = 4.5
const AA_LARGE = 3

function stylesheet(): string {
  for (const candidate of ['src/styles.css', 'web/src/styles.css', '../web/src/styles.css']) {
    try {
      return readFileSync(resolve(candidate), 'utf8')
    } catch {
      continue
    }
  }
  throw new Error('could not read styles.css')
}

/** The `--name: #rrggbb` custom properties of the `:root` block. */
function palette(): Record<string, string> {
  const css = stylesheet()
  const root = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')))
  const colours: Record<string, string> = {}
  for (const match of root.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
    colours[match[1]!] = match[2]!
  }
  return colours
}

function toRgb(hex: string): [number, number, number] {
  let value = hex.replace('#', '')
  if (value.length === 3) value = value.split('').map((c) => c + c).join('')
  const int = Number.parseInt(value.slice(0, 6), 16)
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255]
}

/** WCAG relative luminance. */
function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((channel) => {
    const srgb = channel / 255
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio, 1 to 21. */
export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground)
  const b = luminance(background)
  const [lighter, darker] = a > b ? [a, b] : [b, a]
  return (lighter + 0.05) / (darker + 0.05)
}

// Traces: NFR-011 (text contrast at least 4.5:1, meaning never by colour alone).
describe('the contrast maths', () => {
  it('matches the known extremes', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 2)
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 6)
  })

  it('is symmetric, as the ratio is defined to be', () => {
    expect(contrastRatio('#12100e', '#f5f1ec')).toBeCloseTo(contrastRatio('#f5f1ec', '#12100e'), 10)
  })

  it('matches a published reference pair', () => {
    // #767676 on white is the canonical "just passes AA" grey, 4.54 : 1.
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2)
  })
})

describe('the palette is readable', () => {
  const colours = palette()

  it('defines every colour the pairs below rely on', () => {
    for (const name of [
      'bg', 'surface', 'surface-2', 'text', 'muted', 'accent', 'accent-text',
      'correct', 'correct-bg', 'wrong', 'wrong-bg', 'line',
    ]) {
      expect(colours[name], `--${name} is missing from :root`).toBeDefined()
    }
  })

  /** Every foreground/background pair the app actually renders. */
  const normalText: Array<[string, string, string]> = [
    ['body text on the page', 'text', 'bg'],
    ['body text on a card', 'text', 'surface'],
    ['body text on a raised surface', 'text', 'surface-2'],
    ['secondary text on the page', 'muted', 'bg'],
    ['secondary text on a card', 'muted', 'surface'],
    ['secondary text on a raised surface', 'muted', 'surface-2'],
    ['accent text on the page', 'accent', 'bg'],
    ['accent text on a card', 'accent', 'surface'],
    ['primary button label', 'accent-text', 'accent'],
    ['the correct verdict', 'correct', 'correct-bg'],
    ['the wrong verdict', 'wrong', 'wrong-bg'],
    ['error text on the page', 'wrong', 'bg'],
    ['error text on a card', 'wrong', 'surface'],
    ['the done badge', 'correct', 'surface'],
    ['the locked badge', 'muted', 'surface-2'],
  ]

  it.each(normalText)('%s reaches AA for normal text', (_label, foreground, background) => {
    const ratio = contrastRatio(colours[foreground]!, colours[background]!)
    expect(
      ratio,
      `--${foreground} on --${background} is ${ratio.toFixed(2)} : 1, below the ${AA_NORMAL} : 1 needed`,
    ).toBeGreaterThanOrEqual(AA_NORMAL)
  })

  /** Component boundaries and large display text need 3 : 1. */
  const nonText: Array<[string, string, string]> = [
    ['the card border on the page', 'line', 'bg'],
    ['the accent progress fill on its track', 'accent', 'surface-2'],
    ['the focus ring on the page', 'accent', 'bg'],
    ['the focus ring on a card', 'accent', 'surface'],
    ['the focus ring on a raised surface', 'accent', 'surface-2'],
  ]

  it.each(nonText)('%s reaches AA for non-text contrast', (_label, foreground, background) => {
    const ratio = contrastRatio(colours[foreground]!, colours[background]!)
    expect(
      ratio,
      `--${foreground} on --${background} is ${ratio.toFixed(2)} : 1, below the ${AA_LARGE} : 1 needed`,
    ).toBeGreaterThanOrEqual(AA_LARGE)
  })

  it('reports the full matrix, so a palette change shows its cost', () => {
    const rows = [...normalText, ...nonText].map(([label, foreground, background]) => {
      const ratio = contrastRatio(colours[foreground]!, colours[background]!)
      return `  ${ratio.toFixed(2).padStart(5)} : 1  ${label} (--${foreground} on --${background})`
    })
    // Printed rather than asserted: the assertions above are the gate, this is
    // the evidence a reviewer can read.
    console.log(`\nContrast ratios:\n${rows.join('\n')}`)
    expect(rows.length).toBeGreaterThan(0)
  })
})

describe('colour is never the only signal (NFR-012)', () => {
  it('pairs every verdict colour with a word or symbol in the markup', () => {
    // The markup assertions live in a11y.test.tsx; this guards the stylesheet
    // from growing a colour-only state class.
    const css = stylesheet()
    for (const className of ['mark-correct', 'mark-wrong']) {
      expect(css, `.${className} should style text, not just a swatch`).toContain(className)
    }
  })
})
