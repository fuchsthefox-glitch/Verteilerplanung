import type { Distribution, Field, PlacedDevice, Row } from './types'

/** Prüft, ob ein Gerät mit `widthTE` ab `startTE` in die Reihe passt. */
export function canPlace(row: Row, startTE: number, widthTE: number, ignoreDeviceId?: string): boolean {
  if (!Number.isInteger(startTE) || !Number.isInteger(widthTE)) return false
  if (widthTE < 1 || startTE < 0 || startTE + widthTE > row.widthTE) return false
  const end = startTE + widthTE
  return row.devices.every(
    (d) => d.id === ignoreDeviceId || end <= d.startTE || startTE >= d.startTE + d.spec.widthTE,
  )
}

/** Erste freie Startposition für ein Gerät der Breite `widthTE`, sonst `null`. */
export function findFreeStart(row: Row, widthTE: number): number | null {
  for (let start = 0; start + widthTE <= row.widthTE; start++) {
    if (canPlace(row, start, widthTE)) return start
  }
  return null
}

/** Kleinste zulässige Reihenbreite: rechtes Ende des letzten Geräts, mindestens 1 TE. Nach oben unbegrenzt. */
export function minRowWidth(row: Row): number {
  return Math.max(1, ...row.devices.map((d) => d.startTE + d.spec.widthTE))
}

export function usedTE(row: Row): number {
  return row.devices.reduce((sum, d) => sum + d.spec.widthTE, 0)
}

export function totalTE(dist: Distribution): { used: number; total: number } {
  let used = 0
  let total = 0
  for (const field of dist.fields) {
    for (const row of field.rows) {
      used += usedTE(row)
      total += row.widthTE
    }
  }
  return { used, total }
}

export interface DeviceLocation {
  field: Field
  row: Row
  device: PlacedDevice
}

export function locateDevice(dist: Distribution, deviceId: string): DeviceLocation | undefined {
  for (const field of dist.fields) {
    for (const row of field.rows) {
      const device = row.devices.find((d) => d.id === deviceId)
      if (device) return { field, row, device }
    }
  }
  return undefined
}

export function findRow(dist: Distribution, fieldId: string, rowId: string): Row | undefined {
  return dist.fields.find((f) => f.id === fieldId)?.rows.find((r) => r.id === rowId)
}

export function allDevices(dist: Distribution): PlacedDevice[] {
  return dist.fields.flatMap((f) => f.rows.flatMap((r) => r.devices))
}
