/**
 * Handelsübliche Reihenklemmen, herstellerneutral.
 * Bemessungsströme nach DIN EN 60947-7-1 (Kupfer), Baubreiten als typische Marktwerte.
 */

export type TerminalKind = 'durchgang' | 'n-trenn' | 'pe' | 'doppelstock' | 'etage' | 'sicherung'

export interface TerminalKindInfo {
  label: string
  /** Anzahl Ebenen: so viele aufeinanderfolgende Klemmen teilen sich ein Gehäuse. */
  levels: number
  crossSections: number[]
  /** Feste Breite in mm, sonst nach Querschnitt. */
  fixedWidthMm?: number
}

/** Querschnitt in mm² → Bemessungsstrom in A und typische Breite in mm. */
export const CROSS_SECTIONS: { mm2: number; ratedA: number; widthMm: number }[] = [
  { mm2: 1.5, ratedA: 17.5, widthMm: 4.2 },
  { mm2: 2.5, ratedA: 24, widthMm: 5.2 },
  { mm2: 4, ratedA: 32, widthMm: 6.2 },
  { mm2: 6, ratedA: 41, widthMm: 8.2 },
  { mm2: 10, ratedA: 57, widthMm: 10.2 },
  { mm2: 16, ratedA: 76, widthMm: 12.2 },
  { mm2: 35, ratedA: 125, widthMm: 16.2 },
]

const ALL = CROSS_SECTIONS.map((c) => c.mm2)

export const TERMINAL_KINDS: Record<TerminalKind, TerminalKindInfo> = {
  durchgang: { label: 'Durchgangsklemme', levels: 1, crossSections: ALL },
  'n-trenn': { label: 'N-Trennklemme', levels: 1, crossSections: [1.5, 2.5, 4, 6, 10, 16] },
  pe: { label: 'Schutzleiterklemme (PE)', levels: 1, crossSections: ALL },
  doppelstock: { label: 'Doppelstockklemme', levels: 2, crossSections: [1.5, 2.5, 4] },
  etage: { label: 'Installationsetagenklemme L/N/PE', levels: 3, crossSections: [1.5, 2.5, 4] },
  sicherung: { label: 'Sicherungsklemme 5×20 mm', levels: 1, crossSections: [1.5, 2.5, 4], fixedWidthMm: 8.2 },
}

export const TERMINAL_KIND_IDS = Object.keys(TERMINAL_KINDS) as TerminalKind[]

export function defaultKind(conductor: string): TerminalKind {
  if (conductor === 'PE') return 'pe'
  if (conductor === 'N') return 'n-trenn'
  return 'durchgang'
}

export function ratedCurrent(mm2: number): number | undefined {
  return CROSS_SECTIONS.find((c) => c.mm2 === mm2)?.ratedA
}

/** Kleinster Querschnitt, dessen Bemessungsstrom die Absicherung abdeckt; mindestens der Leitungsquerschnitt. */
export function crossSectionFor(protectionA: number | undefined, cableMm2: number | undefined, kind: TerminalKind): number {
  const allowed = TERMINAL_KINDS[kind].crossSections
  const need = CROSS_SECTIONS.find((c) => allowed.includes(c.mm2) && c.ratedA >= (protectionA ?? 0) && c.mm2 >= (cableMm2 ?? 0))
  return need?.mm2 ?? allowed[allowed.length - 1]
}

export function terminalWidthMm(kind: TerminalKind, mm2: number): number {
  return TERMINAL_KINDS[kind].fixedWidthMm ?? CROSS_SECTIONS.find((c) => c.mm2 === mm2)?.widthMm ?? 5.2
}

export function formatMm2(mm2: number): string {
  return `${String(mm2).replace('.', ',')} mm²`
}
