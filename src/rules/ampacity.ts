import type { InstallationMethod } from '../model/types'

/**
 * Strombelastbarkeit Iz in A für Kupferleiter, PVC-Isolierung (70 °C), Umgebung 30 °C,
 * nach DIN VDE 0298-4 Tabelle 3. Ohne Umrechnungsfaktoren für Häufung oder abweichende Temperatur.
 * Index 0: zwei belastete Adern (Wechselstrom), Index 1: drei belastete Adern (Drehstrom).
 */
const TABLE: Record<number, Record<InstallationMethod, [number, number]>> = {
  1.5: { A1: [15.5, 13.5], A2: [15.5, 13], B1: [17.5, 15.5], B2: [16.5, 15], C: [19.5, 17.5], E: [20, 18.5] },
  2.5: { A1: [19.5, 18], A2: [18.5, 17.5], B1: [24, 21], B2: [23, 20], C: [27, 24], E: [27, 25] },
  4: { A1: [26, 24], A2: [25, 23], B1: [32, 28], B2: [30, 27], C: [36, 32], E: [37, 34] },
  6: { A1: [34, 31], A2: [32, 29], B1: [41, 36], B2: [38, 34], C: [46, 41], E: [48, 43] },
  10: { A1: [46, 42], A2: [43, 39], B1: [57, 50], B2: [52, 46], C: [63, 57], E: [66, 60] },
  16: { A1: [61, 56], A2: [57, 52], B1: [76, 68], B2: [69, 62], C: [85, 76], E: [88, 80] },
  25: { A1: [80, 73], A2: [75, 68], B1: [101, 89], B2: [90, 80], C: [112, 96], E: [117, 101] },
  35: { A1: [99, 89], A2: [92, 83], B1: [125, 110], B2: [111, 99], C: [138, 119], E: [144, 126] },
}

export const CROSS_SECTIONS = Object.keys(TABLE).map(Number).sort((a, b) => a - b)

export const INSTALLATION_METHODS: { id: InstallationMethod; label: string }[] = [
  { id: 'A1', label: 'A1 – Aderleitung im Rohr in wärmegedämmter Wand' },
  { id: 'A2', label: 'A2 – Mantelleitung im Rohr in wärmegedämmter Wand' },
  { id: 'B1', label: 'B1 – Aderleitung im Rohr auf/in der Wand' },
  { id: 'B2', label: 'B2 – Mantelleitung im Rohr auf/in der Wand' },
  { id: 'C', label: 'C – Mantelleitung direkt auf/in der Wand' },
  { id: 'E', label: 'E – frei in Luft (Kabelpritsche)' },
]

export function ampacity(crossSectionMm2: number, method: InstallationMethod, threePhase: boolean): number | undefined {
  return TABLE[crossSectionMm2]?.[method]?.[threePhase ? 1 : 0]
}
