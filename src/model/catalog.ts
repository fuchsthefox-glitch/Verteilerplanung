import type { DeviceCategory, DeviceSpec, DeviceTemplate } from './types'

export const CATEGORY_LABELS: Record<DeviceCategory, string> = {
  hauptschalter: 'Hauptschalter',
  ls: 'Leitungsschutzschalter (LS)',
  rcd: 'Fehlerstrom-Schutzschalter (RCD)',
  rcbo: 'FI/LS-Schalter (RCBO)',
  uess: 'Überspannungsschutz (SPD)',
  schuetz: 'Schütze / Relais',
  klemme: 'Klemmen',
  leerfeld: 'Leerfelder',
}

/** Kennbuchstabe für das Betriebsmittelkennzeichen (DIN EN IEC 81346-2). */
export const DESIGNATION_PREFIX: Record<DeviceCategory, string> = {
  hauptschalter: 'Q',
  ls: 'F',
  rcd: 'F',
  rcbo: 'F',
  uess: 'F',
  schuetz: 'Q',
  klemme: 'X',
  leerfeld: '',
}

/** Generischer, herstellerneutraler Gerätekatalog. */
export const CATALOG: DeviceTemplate[] = [
  { id: 'hs-3p-63', category: 'hauptschalter', label: 'Hauptschalter 3-polig 63 A', widthTE: 3, poles: '3', ratedCurrentA: 63 },
  { id: 'hs-4p-63', category: 'hauptschalter', label: 'Hauptschalter 4-polig 63 A', widthTE: 4, poles: '4', ratedCurrentA: 63 },

  { id: 'ls-1p-b10', category: 'ls', label: 'LS 1-polig B10', widthTE: 1, poles: '1', ratedCurrentA: 10, characteristic: 'B', breakingCapacityKA: 6 },
  { id: 'ls-1p-b16', category: 'ls', label: 'LS 1-polig B16', widthTE: 1, poles: '1', ratedCurrentA: 16, characteristic: 'B', breakingCapacityKA: 6 },
  { id: 'ls-1p-c16', category: 'ls', label: 'LS 1-polig C16', widthTE: 1, poles: '1', ratedCurrentA: 16, characteristic: 'C', breakingCapacityKA: 6 },
  { id: 'ls-3p-b16', category: 'ls', label: 'LS 3-polig B16', widthTE: 3, poles: '3', ratedCurrentA: 16, characteristic: 'B', breakingCapacityKA: 6 },
  { id: 'ls-3p-b20', category: 'ls', label: 'LS 3-polig B20', widthTE: 3, poles: '3', ratedCurrentA: 20, characteristic: 'B', breakingCapacityKA: 6 },
  { id: 'ls-3p-c32', category: 'ls', label: 'LS 3-polig C32', widthTE: 3, poles: '3', ratedCurrentA: 32, characteristic: 'C', breakingCapacityKA: 10 },

  { id: 'rcd-2p-40-30-a', category: 'rcd', label: 'RCD 2-polig 40 A 30 mA Typ A', widthTE: 2, poles: '2', ratedCurrentA: 40, residualCurrentMA: 30, rcdType: 'A' },
  { id: 'rcd-4p-40-30-a', category: 'rcd', label: 'RCD 4-polig 40 A 30 mA Typ A', widthTE: 4, poles: '4', ratedCurrentA: 40, residualCurrentMA: 30, rcdType: 'A' },
  { id: 'rcd-4p-63-30-a', category: 'rcd', label: 'RCD 4-polig 63 A 30 mA Typ A', widthTE: 4, poles: '4', ratedCurrentA: 63, residualCurrentMA: 30, rcdType: 'A' },
  { id: 'rcd-4p-40-30-b', category: 'rcd', label: 'RCD 4-polig 40 A 30 mA Typ B', widthTE: 4, poles: '4', ratedCurrentA: 40, residualCurrentMA: 30, rcdType: 'B' },

  { id: 'rcbo-1n-b16-30-a', category: 'rcbo', label: 'RCBO 1+N B16 30 mA Typ A', widthTE: 2, poles: '1+N', ratedCurrentA: 16, characteristic: 'B', breakingCapacityKA: 6, residualCurrentMA: 30, rcdType: 'A' },
  { id: 'rcbo-1n-c16-30-a', category: 'rcbo', label: 'RCBO 1+N C16 30 mA Typ A', widthTE: 2, poles: '1+N', ratedCurrentA: 16, characteristic: 'C', breakingCapacityKA: 6, residualCurrentMA: 30, rcdType: 'A' },

  { id: 'spd-t1t2-3n', category: 'uess', label: 'SPD Typ 1+2, 3+N', widthTE: 4, poles: '3+N', spdClass: 'T1+T2' },
  { id: 'spd-t2-3n', category: 'uess', label: 'SPD Typ 2, 3+N', widthTE: 4, poles: '3+N', spdClass: 'T2' },

  { id: 'k-25-4s', category: 'schuetz', label: 'Installationsschütz 25 A 4 S', widthTE: 2, poles: '4', ratedCurrentA: 25 },
  { id: 'stoss-16-1s', category: 'schuetz', label: 'Stromstoßschalter 16 A 1 S', widthTE: 1, poles: '1', ratedCurrentA: 16 },

  { id: 'x-pe-n-4', category: 'klemme', label: 'N/PE-Klemmblock 4 TE', widthTE: 4 },
  { id: 'x-1', category: 'klemme', label: 'Reihenklemme 1 TE', widthTE: 1 },

  { id: 'blank-1', category: 'leerfeld', label: 'Leerfeld 1 TE', widthTE: 1 },
  { id: 'blank-2', category: 'leerfeld', label: 'Leerfeld 2 TE', widthTE: 2 },
]

export function findTemplate(id: string): DeviceTemplate | undefined {
  return CATALOG.find((t) => t.id === id)
}

/** Kurzbeschriftung für die Gerätefront, z. B. "B16" oder "40A/30mA A". */
export function shortLabel(spec: DeviceSpec): string {
  switch (spec.category) {
    case 'ls':
      return `${spec.characteristic ?? ''}${spec.ratedCurrentA ?? ''}`
    case 'rcd':
      return `${spec.ratedCurrentA}A ${spec.residualCurrentMA}mA ${spec.rcdType}`
    case 'rcbo':
      return `${spec.characteristic}${spec.ratedCurrentA} ${spec.residualCurrentMA}mA`
    case 'hauptschalter':
      return `HS ${spec.ratedCurrentA}A`
    case 'uess':
      return `SPD ${spec.spdClass}`
    case 'schuetz':
      return `${spec.ratedCurrentA}A`
    case 'klemme':
      return 'Klemme'
    case 'leerfeld':
      return ''
  }
}
