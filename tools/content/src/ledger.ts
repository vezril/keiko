/**
 * The ID ledger (FR-008, architecture 6.1).
 *
 * Every ID the content has ever used, plus a retired map. The check compares
 * live content against it, so a rename or a deletion cannot silently orphan a
 * student's progress: it shows up as a failing build that the author must
 * resolve on purpose, either by restoring the ID or by retiring it with a
 * `replacedBy`.
 *
 * `ledger --write` adds newly authored IDs and retires IDs the content has
 * dropped. It never removes an ID, and it never invents a `replacedBy`:
 * deciding that a renamed item is "the same item" is the author's call,
 * because it decides whether progress moves or is dropped.
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import type { RawContent } from './load.ts'
import type { IdLedger } from './types.ts'

/** Every ID the authored content currently uses. */
export function liveIds(raw: RawContent): string[] {
  const live = new Set<string>()
  for (const id of raw.vocab.keys()) live.add(id)
  for (const id of raw.dojoKun.keys()) live.add(id)
  for (const id of raw.modules.keys()) live.add(id)
  for (const id of raw.belts.keys()) live.add(id)
  for (const [id, { kata }] of raw.kata) {
    live.add(id)
    for (const step of kata.steps ?? []) if (typeof step.id === 'string' && step.id !== '') live.add(step.id)
  }
  for (const { belt } of raw.belts.values()) {
    for (const requirement of belt.requirements ?? []) {
      if (typeof requirement.id === 'string' && requirement.id !== '') live.add(requirement.id)
    }
  }
  return [...live].sort()
}

export interface LedgerUpdate {
  ledger: IdLedger
  added: string[]
  retired: string[]
}

export function updateLedger(raw: RawContent, existing: IdLedger | null): LedgerUpdate {
  const live = liveIds(raw)
  const liveSet = new Set(live)
  const known = new Set(existing?.ids ?? [])
  const retiredMap = { ...(existing?.retired ?? {}) }

  const added = live.filter((id) => !known.has(id))
  // An ID that content no longer uses gets retired, with no replacedBy: the
  // author fills that in if the item was renamed rather than removed.
  const newlyRetired = [...known].filter((id) => !liveSet.has(id) && retiredMap[id] === undefined).sort()
  for (const id of newlyRetired) retiredMap[id] = {}

  // A previously retired ID that came back is no longer retired.
  for (const id of Object.keys(retiredMap)) {
    if (liveSet.has(id)) delete retiredMap[id]
  }

  const ids = [...new Set([...known, ...live])].sort()
  return { ledger: { ids, retired: retiredMap }, added, retired: newlyRetired }
}

export function readLedgerFile(contentDir: string): IdLedger | null {
  const file = join(contentDir, 'id-ledger.yaml')
  if (!existsSync(file)) return null
  const parsed = parse(readFileSync(file, 'utf8'), { version: '1.2' }) as Partial<IdLedger> | null
  if (parsed === null || typeof parsed !== 'object') return null
  return { ids: parsed.ids ?? [], retired: parsed.retired ?? {} }
}

const HEADER = `# The ID ledger (FR-008, architecture 6.1).
#
# Every ID the content has ever used. IDs are assigned once, are opaque to
# meaning, and are NEVER reused for a different thing: a student's progress is
# keyed by these strings, so reusing an ID would silently attach one item's
# review history to another.
#
# Maintained by \`npm run -w @keiko/content ledger -- --write\`, which adds new
# IDs and retires dropped ones. It deliberately does not fill in \`replacedBy\`:
# deciding that a renamed item is still the same item decides whether a
# student's progress moves or is dropped, and that is the author's call.
#
# To rename an item: keep its ID. To replace an item: retire the old ID with
# \`replacedBy\` pointing at the new one.
`

export function serialiseLedger(ledger: IdLedger): string {
  const lines: string[] = [HEADER, 'ids:']
  for (const id of ledger.ids) lines.push(`  - ${id}`)
  lines.push('')
  const retiredKeys = Object.keys(ledger.retired).sort()
  if (retiredKeys.length === 0) {
    lines.push('# No IDs have been retired yet.')
    lines.push('retired: {}')
  } else {
    lines.push('retired:')
    for (const id of retiredKeys) {
      const record = ledger.retired[id]
      lines.push(`  ${id}:`)
      if (record?.replacedBy !== undefined) lines.push(`    replacedBy: ${record.replacedBy}`)
      if (record?.note !== undefined) lines.push(`    note: ${JSON.stringify(record.note)}`)
      if (record?.replacedBy === undefined && record?.note === undefined) {
        lines.push('    # No replacedBy: progress on this item is dropped, not moved.')
      }
    }
  }
  return lines.join('\n') + '\n'
}

export function writeLedger(contentDir: string, ledger: IdLedger): void {
  writeFileSync(join(contentDir, 'id-ledger.yaml'), serialiseLedger(ledger), 'utf8')
}
