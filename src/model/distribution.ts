import { nextDesignation, renumber } from './designation'
import { newId } from './id'
import { canPlace, findFreeStart, findRow, locateDevice, minRowWidth } from './layout'
import { buildTerminalPlan, removedKeys, stripTemplate, syncStrips } from './terminals'
import type { Circuit, DeviceTemplate, TerminalEdits, TerminalPatch, Distribution, Field, NetworkSystem, PlacedDevice, Row, SlotRef } from './types'

export const DEFAULT_ROW_WIDTH_TE = 12

export function createRow(widthTE = DEFAULT_ROW_WIDTH_TE): Row {
  return { id: newId('row'), widthTE, devices: [] }
}

export function createField(name: string, rows: number, rowWidthTE = DEFAULT_ROW_WIDTH_TE): Field {
  return { id: newId('field'), name, rows: Array.from({ length: rows }, () => createRow(rowWidthTE)) }
}

export interface CreateOptions {
  name?: string
  fields?: number
  rowsPerField?: number
  rowWidthTE?: number
}

export function createDistribution(opts: CreateOptions = {}): Distribution {
  const { name = 'Unterverteilung', fields = 2, rowsPerField = 4, rowWidthTE = DEFAULT_ROW_WIDTH_TE } = opts
  return {
    schemaVersion: 1,
    id: newId('dist'),
    name,
    fields: Array.from({ length: fields }, (_, i) => createField(`Feld ${i + 1}`, rowsPerField, rowWidthTE)),
  }
}

export type DevicePatch = Partial<Pick<PlacedDevice, 'designation' | 'designationManual' | 'feedFromId' | 'phase' | 'controlledBy'>> & {
  circuit?: Partial<Circuit>
}

export type Action =
  | { type: 'addDevice'; template: DeviceTemplate; target: SlotRef }
  | { type: 'addDeviceAnywhere'; template: DeviceTemplate }
  | { type: 'moveDevice'; deviceId: string; target: SlotRef }
  | { type: 'removeDevice'; deviceId: string }
  | { type: 'updateDevice'; deviceId: string; patch: DevicePatch }
  | { type: 'rename'; name: string }
  | { type: 'setNetwork'; network: NetworkSystem }
  | { type: 'addField'; rows?: number }
  | { type: 'removeField'; fieldId: string }
  | { type: 'addRow'; fieldId: string }
  | { type: 'removeRow'; fieldId: string; rowId: string }
  | { type: 'setRowWidth'; fieldId: string; rowId: string; widthTE: number }
  | { type: 'load'; distribution: Distribution }
  | { type: 'editTerminal'; key: string; patch: TerminalPatch }
  | { type: 'editTerminals'; keys: string[]; patch: TerminalPatch }
  | { type: 'removeTerminal'; key: string }
  | { type: 'restoreTerminals'; stripKey: string }
  | { type: 'addTerminal'; stripKey: string; afterKey?: string }
  | { type: 'addBridge'; stripKey: string; keys: string[] }
  | { type: 'removeBridge'; id: string }
  | { type: 'nBridge'; stripKey: string }
  | { type: 'placeStrip'; stripKey: string }

function mapRows(dist: Distribution, fn: (row: Row, field: Field) => Row): Distribution {
  return {
    ...dist,
    fields: dist.fields.map((field) => ({ ...field, rows: field.rows.map((row) => fn(row, field)) })),
  }
}

function instantiate(dist: Distribution, template: DeviceTemplate, startTE: number): PlacedDevice {
  const { id: templateId, ...spec } = template
  return {
    id: newId('dev'),
    templateId,
    spec,
    startTE,
    designation: nextDesignation(dist, template),
    circuit: { description: '' },
  }
}

function insert(dist: Distribution, rowId: string, device: PlacedDevice): Distribution {
  return mapRows(dist, (row) =>
    row.id === rowId
      ? { ...row, devices: [...row.devices, device].sort((a, b) => a.startTE - b.startTE) }
      : row,
  )
}

function remove(dist: Distribution, deviceId: string): Distribution {
  return mapRows(dist, (row) =>
    row.devices.some((d) => d.id === deviceId)
      ? { ...row, devices: row.devices.filter((d) => d.id !== deviceId) }
      : row,
  )
}

/**
 * Reiner Reducer für alle Änderungen am Verteiler.
 * Ungültige Aktionen (Überlappung, außerhalb der Reihe, …) lassen den Zustand unverändert.
 */
export function reducer(dist: Distribution, action: Action): Distribution {
  const next = baseReducer(dist, action)
  return next === dist ? dist : syncStrips(renumber(next))
}

function baseReducer(dist: Distribution, action: Action): Distribution {
  switch (action.type) {
    case 'addDevice': {
      const row = findRow(dist, action.target.fieldId, action.target.rowId)
      if (!row || !canPlace(row, action.target.startTE, action.template.widthTE)) return dist
      return insert(dist, row.id, instantiate(dist, action.template, action.target.startTE))
    }
    case 'addDeviceAnywhere': {
      for (const field of dist.fields) {
        for (const row of field.rows) {
          const start = findFreeStart(row, action.template.widthTE)
          if (start !== null) return insert(dist, row.id, instantiate(dist, action.template, start))
        }
      }
      return dist
    }
    case 'moveDevice': {
      const loc = locateDevice(dist, action.deviceId)
      const target = findRow(dist, action.target.fieldId, action.target.rowId)
      if (!loc || !target) return dist
      if (!canPlace(target, action.target.startTE, loc.device.spec.widthTE, loc.device.id)) return dist
      const moved = { ...loc.device, startTE: action.target.startTE }
      return insert(remove(dist, loc.device.id), target.id, moved)
    }
    case 'removeDevice': {
      if (!locateDevice(dist, action.deviceId)) return dist
      // Verknüpfungen auf das entfernte Gerät lösen
      return mapRows(remove(dist, action.deviceId), (row) =>
        row.devices.some((d) => d.controlledBy?.some((c) => c.deviceId === action.deviceId) || d.feedFromId === action.deviceId)
          ? {
              ...row,
              devices: row.devices.map((d) => ({
                ...d,
                controlledBy: d.controlledBy?.filter((c) => c.deviceId !== action.deviceId),
                feedFromId: d.feedFromId === action.deviceId ? undefined : d.feedFromId,
              })),
            }
          : row,
      )
    }
    case 'updateDevice': {
      const { circuit, ...rest } = action.patch
      return mapRows(dist, (row) =>
        row.devices.some((d) => d.id === action.deviceId)
          ? {
              ...row,
              devices: row.devices.map((d) =>
                d.id === action.deviceId ? { ...d, ...rest, circuit: { ...d.circuit, ...circuit } } : d,
              ),
            }
          : row,
      )
    }
    case 'rename':
      return { ...dist, name: action.name }
    case 'setNetwork':
      return { ...dist, network: action.network }
    case 'addField': {
      const width = dist.fields[0]?.rows[0]?.widthTE ?? DEFAULT_ROW_WIDTH_TE
      const rows = action.rows ?? dist.fields[0]?.rows.length ?? 4
      return { ...dist, fields: [...dist.fields, createField(`Feld ${dist.fields.length + 1}`, rows, width)] }
    }
    case 'removeField': {
      const field = dist.fields.find((f) => f.id === action.fieldId)
      if (!field || dist.fields.length <= 1 || field.rows.some((r) => r.devices.length > 0)) return dist
      return { ...dist, fields: dist.fields.filter((f) => f.id !== action.fieldId) }
    }
    case 'addRow':
      return {
        ...dist,
        fields: dist.fields.map((f) =>
          f.id === action.fieldId ? { ...f, rows: [...f.rows, createRow(f.rows.at(-1)?.widthTE)] } : f,
        ),
      }
    case 'removeRow': {
      const field = dist.fields.find((f) => f.id === action.fieldId)
      const row = field?.rows.find((r) => r.id === action.rowId)
      if (!field || !row || row.devices.length > 0 || field.rows.length <= 1) return dist
      return {
        ...dist,
        fields: dist.fields.map((f) =>
          f.id === field.id ? { ...f, rows: f.rows.filter((r) => r.id !== row.id) } : f,
        ),
      }
    }
    case 'setRowWidth': {
      const row = findRow(dist, action.fieldId, action.rowId)
      if (!row || !Number.isInteger(action.widthTE) || action.widthTE < minRowWidth(row)) return dist
      return mapRows(dist, (r) => (r.id === row.id ? { ...r, widthTE: action.widthTE } : r))
    }
    case 'load':
      return action.distribution
    case 'editTerminal': {
      const t = edits(dist)
      if (t.extra?.some((x) => x.key === action.key)) {
        return withEdits(dist, { ...t, extra: t.extra.map((x) => (x.key === action.key ? { ...x, ...action.patch } : x)) })
      }
      return withEdits(dist, { ...t, changed: { ...t.changed, [action.key]: { ...t.changed?.[action.key], ...action.patch } } })
    }
    case 'editTerminals':
      return action.keys.reduce((d, key) => baseReducer(d, { type: 'editTerminal', key, patch: action.patch }), dist)
    case 'removeTerminal': {
      const t = edits(dist)
      const bridges = t.bridges?.map((b) => ({ ...b, keys: b.keys.filter((k) => k !== action.key) })).filter((b) => b.keys.length >= 2)
      if (t.extra?.some((x) => x.key === action.key)) {
        return withEdits(dist, { ...t, bridges, extra: t.extra.filter((x) => x.key !== action.key) })
      }
      return withEdits(dist, { ...t, bridges, changed: { ...t.changed, [action.key]: { ...t.changed?.[action.key], removed: true } } })
    }
    case 'restoreTerminals': {
      const keys = removedKeys(dist, action.stripKey)
      if (keys.length === 0) return dist
      const t = edits(dist)
      const changed = { ...t.changed }
      for (const k of keys) changed[k] = { ...changed[k], removed: false }
      return withEdits(dist, { ...t, changed })
    }
    case 'addTerminal': {
      const t = edits(dist)
      return withEdits(dist, { ...t, extra: [...(t.extra ?? []), { key: newId('kl'), stripKey: action.stripKey, afterKey: action.afterKey }] })
    }
    case 'addBridge': {
      const keys = [...new Set(action.keys)]
      if (keys.length < 2) return dist
      const t = edits(dist)
      return withEdits(dist, { ...t, bridges: [...(t.bridges ?? []), { id: newId('br'), stripKey: action.stripKey, keys }] })
    }
    case 'removeBridge': {
      const t = edits(dist)
      if (!t.bridges?.some((b) => b.id === action.id)) return dist
      return withEdits(dist, { ...t, bridges: t.bridges.filter((b) => b.id !== action.id) })
    }
    case 'nBridge': {
      const strip = buildTerminalPlan(dist).find((st) => st.key === action.stripKey)
      const keys = strip?.terminals.filter((x) => x.conductor === 'N').map((x) => x.key) ?? []
      return reducer(dist, { type: 'addBridge', stripKey: action.stripKey, keys })
    }
    case 'placeStrip': {
      const strip = buildTerminalPlan(dist).find((st) => st.key === action.stripKey)
      if (!strip || allDevicesHaveStrip(dist, strip.key)) return dist
      const template = stripTemplate(strip)
      for (const field of dist.fields) {
        for (const row of field.rows) {
          const start = findFreeStart(row, template.widthTE)
          if (start !== null) return insert(dist, row.id, { ...instantiate(dist, template, start), stripKey: strip.key, designation: strip.designation })
        }
      }
      return dist
    }
  }
}

function edits(dist: Distribution): TerminalEdits {
  return dist.terminals ?? {}
}

function withEdits(dist: Distribution, terminals: TerminalEdits): Distribution {
  return { ...dist, terminals }
}

function allDevicesHaveStrip(dist: Distribution, stripKey: string): boolean {
  return dist.fields.some((f) => f.rows.some((r) => r.devices.some((d) => d.stripKey === stripKey)))
}

/** Minimale Prüfung importierter Daten. */
export function isDistribution(value: unknown): value is Distribution {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Partial<Distribution>
  return (
    v.schemaVersion === 1 &&
    typeof v.name === 'string' &&
    Array.isArray(v.fields) &&
    v.fields.every((f) => Array.isArray(f.rows) && f.rows.every((r) => Array.isArray(r.devices)))
  )
}
