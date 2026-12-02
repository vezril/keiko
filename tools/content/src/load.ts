/**
 * Read the authored YAML tree into a raw model.
 *
 * Parsing is YAML 1.2 (the `yaml` package default), so the bare words `no`,
 * `on`, `yes` and `off` stay strings. That matters: `no` is common romaji and
 * YAML 1.1 would turn it into a boolean (architecture 5.1).
 *
 * This module only reads and shapes. It reports a diagnostic for anything it
 * cannot read at all, and leaves every semantic judgement to `check.ts`.
 */

import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { parse } from 'yaml'
import type { Diagnostics } from './diagnostics.ts'
import type {
  AuthoredBelt,
  AuthoredDojoKun,
  AuthoredKata,
  AuthoredModule,
  AuthoredVocab,
  IdLedger,
  SrsSettings,
} from './types.ts'

export interface RawContent {
  root: string
  /** Belt order and names, from `content/belts.yaml`. */
  beltOrder: Array<{ id: string; name: { en: string; fr: string }; order: number; dir: string }>
  belts: Map<string, { belt: AuthoredBelt; file: string }>
  modules: Map<string, { module: AuthoredModule; belt: string; file: string }>
  vocab: Map<string, { entry: AuthoredVocab; file: string }>
  dojoKun: Map<string, { entry: AuthoredDojoKun; file: string }>
  kata: Map<string, { kata: AuthoredKata; file: string }>
  srs: SrsSettings | null
  ledger: IdLedger | null
  /** Files that failed to parse, so the check can stop cleanly. */
  unreadable: string[]
}

function listYaml(dir: string): string[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return []
  return readdirSync(dir)
    .filter((name) => name.endsWith('.yaml') || name.endsWith('.yml'))
    .sort()
    .map((name) => join(dir, name))
}

function readYaml(file: string, diags: Diagnostics, rootForDisplay: string): unknown {
  const display = relative(rootForDisplay, file) || file
  try {
    // `version: '1.2'` is the default but stating it makes the intent explicit
    // and survives a future change of the library default.
    return parse(readFileSync(file, 'utf8'), { version: '1.2' })
  } catch (cause) {
    diags.error('yaml-parse', `cannot parse YAML: ${(cause as Error).message}`, { file: display })
    return undefined
  }
}

/** Load the whole `content/` tree. `root` is the content directory. */
export function loadContent(root: string, diags: Diagnostics): RawContent {
  const base = root
  const display = (file: string) => relative(base, file).split(sep).join('/')
  const raw: RawContent = {
    root,
    beltOrder: [],
    belts: new Map(),
    modules: new Map(),
    vocab: new Map(),
    dojoKun: new Map(),
    kata: new Map(),
    srs: null,
    ledger: null,
    unreadable: [],
  }

  if (!existsSync(root)) {
    diags.error('no-content', `content directory not found: ${root}`)
    return raw
  }

  // --- belts.yaml -----------------------------------------------------------
  const beltsFile = join(root, 'belts.yaml')
  if (!existsSync(beltsFile)) {
    diags.error('no-belts', 'content/belts.yaml is required', { file: 'belts.yaml' })
  } else {
    const parsed = readYaml(beltsFile, diags, base)
    if (Array.isArray(parsed)) {
      parsed.forEach((entry, index) => {
        const record = entry as Record<string, unknown>
        const id = typeof record.id === 'string' ? record.id : ''
        if (!id) {
          diags.error('belt-id', `belts.yaml entry ${index} has no id`, { file: 'belts.yaml' })
          return
        }
        raw.beltOrder.push({
          id,
          name: (record.name as { en: string; fr: string }) ?? { en: '', fr: '' },
          order: typeof record.order === 'number' ? record.order : index + 1,
          dir: typeof record.dir === 'string' ? record.dir : id.replace(/^belt\./, ''),
        })
      })
    } else if (parsed !== undefined) {
      diags.error('belts-shape', 'belts.yaml must be a list of belts', { file: 'belts.yaml' })
    }
  }

  // --- srs.yaml -------------------------------------------------------------
  const srsFile = join(root, 'srs.yaml')
  if (!existsSync(srsFile)) {
    diags.error('no-srs', 'content/srs.yaml is required (ADR-0005 pins every value)', { file: 'srs.yaml' })
  } else {
    const parsed = readYaml(srsFile, diags, base)
    if (parsed && typeof parsed === 'object') raw.srs = parsed as SrsSettings
  }

  // --- id-ledger.yaml -------------------------------------------------------
  const ledgerFile = join(root, 'id-ledger.yaml')
  if (existsSync(ledgerFile)) {
    const parsed = readYaml(ledgerFile, diags, base) as Partial<IdLedger> | undefined
    if (parsed && typeof parsed === 'object') {
      raw.ledger = { ids: parsed.ids ?? [], retired: parsed.retired ?? {} }
    }
  }

  // --- vocabulary entries ---------------------------------------------------
  for (const file of listYaml(join(root, 'entries', 'vocab'))) {
    const parsed = readYaml(file, diags, base)
    if (!Array.isArray(parsed)) {
      if (parsed !== undefined) {
        diags.error('vocab-shape', 'a vocabulary file must be a list of entries', { file: display(file) })
      }
      continue
    }
    parsed.forEach((entry, index) => {
      const record = entry as AuthoredVocab
      if (!record || typeof record.id !== 'string' || record.id === '') {
        diags.error('vocab-id', `entry ${index} has no id`, { file: display(file) })
        return
      }
      if (raw.vocab.has(record.id)) {
        diags.error('duplicate-id', `duplicate vocabulary id, first seen in ${raw.vocab.get(record.id)!.file}`, {
          file: display(file),
          id: record.id,
        })
        return
      }
      raw.vocab.set(record.id, { entry: record, file: display(file) })
    })
  }

  // --- dojo-kun entries -----------------------------------------------------
  const dojoKunFiles = [join(root, 'entries', 'dojo-kun.yaml'), ...listYaml(join(root, 'entries', 'dojo-kun'))]
  for (const file of dojoKunFiles) {
    if (!existsSync(file)) continue
    const parsed = readYaml(file, diags, base)
    if (!Array.isArray(parsed)) {
      if (parsed !== undefined) {
        diags.error('dojo-kun-shape', 'a dojo-kun file must be a list of lines', { file: display(file) })
      }
      continue
    }
    parsed.forEach((entry, index) => {
      const record = entry as AuthoredDojoKun
      if (!record || typeof record.id !== 'string' || record.id === '') {
        diags.error('dojo-kun-id', `line ${index} has no id`, { file: display(file) })
        return
      }
      if (raw.dojoKun.has(record.id)) {
        diags.error('duplicate-id', `duplicate dojo-kun id, first seen in ${raw.dojoKun.get(record.id)!.file}`, {
          file: display(file),
          id: record.id,
        })
        return
      }
      raw.dojoKun.set(record.id, { entry: record, file: display(file) })
    })
  }

  // --- kata -----------------------------------------------------------------
  for (const file of listYaml(join(root, 'kata'))) {
    const parsed = readYaml(file, diags, base)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      if (parsed !== undefined) {
        diags.error('kata-shape', 'a kata file must be a mapping with id, name and steps', { file: display(file) })
      }
      continue
    }
    const record = parsed as AuthoredKata
    if (typeof record.id !== 'string' || record.id === '') {
      diags.error('kata-id', 'kata has no id', { file: display(file) })
      continue
    }
    if (raw.kata.has(record.id)) {
      diags.error('duplicate-id', `duplicate kata id, first seen in ${raw.kata.get(record.id)!.file}`, {
        file: display(file),
        id: record.id,
      })
      continue
    }
    raw.kata.set(record.id, { kata: record, file: display(file) })
  }

  // --- belts and their modules ---------------------------------------------
  for (const belt of raw.beltOrder) {
    const beltDir = join(root, 'belts', belt.dir)
    const beltFile = join(beltDir, 'belt.yaml')
    if (!existsSync(beltFile)) {
      diags.error('no-belt-file', `belt ${belt.id} has no belts/${belt.dir}/belt.yaml`, { id: belt.id })
      continue
    }
    const parsed = readYaml(beltFile, diags, base)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      if (parsed !== undefined) {
        diags.error('belt-shape', 'belt.yaml must be a mapping', { file: display(beltFile), id: belt.id })
      }
      continue
    }
    const record = parsed as AuthoredBelt
    record.id = record.id ?? belt.id
    record.name = record.name ?? belt.name
    record.order = belt.order
    raw.belts.set(belt.id, { belt: record, file: display(beltFile) })

    for (const file of listYaml(join(beltDir, 'modules'))) {
      const parsedModule = readYaml(file, diags, base)
      if (!parsedModule || typeof parsedModule !== 'object' || Array.isArray(parsedModule)) {
        if (parsedModule !== undefined) {
          diags.error('module-shape', 'a module file must be a mapping', { file: display(file) })
        }
        continue
      }
      const moduleRecord = parsedModule as AuthoredModule
      if (typeof moduleRecord.id !== 'string' || moduleRecord.id === '') {
        diags.error('module-id', 'module has no id', { file: display(file) })
        continue
      }
      if (raw.modules.has(moduleRecord.id)) {
        diags.error('duplicate-id', `duplicate module id, first seen in ${raw.modules.get(moduleRecord.id)!.file}`, {
          file: display(file),
          id: moduleRecord.id,
        })
        continue
      }
      raw.modules.set(moduleRecord.id, { module: moduleRecord, belt: belt.id, file: display(file) })
    }
  }

  return raw
}
