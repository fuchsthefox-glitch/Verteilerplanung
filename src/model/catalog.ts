import type { DeviceCategory, DeviceSpec, DeviceTemplate } from './types'

export const CATEGORY_LABELS: Record<DeviceCategory, string> = {
  hauptschalter: 'Hauptschalter',
  ls: 'Leitungsschutzschalter (LS)',
  rcd: 'Fehlerstrom-Schutzschalter (RCD)',
  rcbo: 'FI/LS-Schalter (RCBO)',
  uess: 'Überspannungsschutz (SPD)',
  schuetz: 'Schütze / Relais',
  zaehler: 'Zwischenzähler',
  klemme: 'Klemmen',
  leerfeld: 'Leerfelder',
  knx: 'KNX (Bussystem)',
  smarthome: 'Smart-Home-Steuerung',
}

/** Kennbuchstabe für das Betriebsmittelkennzeichen (DIN EN IEC 81346-2). */
export const DESIGNATION_PREFIX: Record<DeviceCategory, string> = {
  hauptschalter: 'Q',
  ls: 'F',
  rcd: 'F',
  rcbo: 'F',
  uess: 'F',
  schuetz: 'Q',
  zaehler: 'P',
  klemme: 'X',
  leerfeld: '',
  knx: 'K',
  smarthome: 'K',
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

  // Zwischenzähler (MID), direkte Messung oder Wandlermessung …/5 A
  { id: 'zz-1p-d-45', category: 'zaehler', label: 'Zwischenzähler 1-phasig direkt 45 A', widthTE: 1, ratedCurrentA: 45, meterMeasurement: 'direkt', meterPhases: 1 },
  { id: 'zz-3p-d-65', category: 'zaehler', label: 'Zwischenzähler Drehstrom direkt 65 A', widthTE: 4, ratedCurrentA: 65, meterMeasurement: 'direkt', meterPhases: 3 },
  { id: 'zz-3p-d-100', category: 'zaehler', label: 'Zwischenzähler Drehstrom direkt 100 A', widthTE: 4, ratedCurrentA: 100, meterMeasurement: 'direkt', meterPhases: 3 },
  { id: 'zz-1p-w', category: 'zaehler', label: 'Zwischenzähler 1-phasig Wandler …/5 A', widthTE: 2, meterMeasurement: 'wandler', meterPhases: 1 },
  { id: 'zz-3p-w', category: 'zaehler', label: 'Zwischenzähler Drehstrom Wandler …/5 A', widthTE: 4, meterMeasurement: 'wandler', meterPhases: 3 },

  { id: 'x-pe-n-4', category: 'klemme', label: 'N/PE-Klemmblock 4 TE', widthTE: 4 },
  { id: 'x-1', category: 'klemme', label: 'Reihenklemme 1 TE', widthTE: 1 },

  { id: 'blank-1', category: 'leerfeld', label: 'Leerfeld 1 TE', widthTE: 1 },
  { id: 'blank-2', category: 'leerfeld', label: 'Leerfeld 2 TE', widthTE: 2 },

  // KNX: offener Standard (ISO/IEC 14543-3), typische Baubreiten und Busstromaufnahmen
  { id: 'knx-ps-640', category: 'knx', label: 'KNX-Spannungsversorgung 640 mA', widthTE: 4, busSupplyMA: 640, designationPrefix: 'G' },
  { id: 'knx-ps-320', category: 'knx', label: 'KNX-Spannungsversorgung 320 mA', widthTE: 4, busSupplyMA: 320, designationPrefix: 'G' },
  { id: 'knx-ip', category: 'knx', label: 'KNX-IP-Schnittstelle', widthTE: 2, busLoadMA: 10 },
  { id: 'knx-lk', category: 'knx', label: 'KNX-Linien-/Bereichskoppler', widthTE: 2, busLoadMA: 10 },
  { id: 'knx-sa-4', category: 'knx', label: 'KNX-Schaltaktor 4-fach 16 A', widthTE: 4, channels: 4, channelCurrentA: 16, busLoadMA: 10 },
  { id: 'knx-sa-8', category: 'knx', label: 'KNX-Schaltaktor 8-fach 16 A', widthTE: 8, channels: 8, channelCurrentA: 16, busLoadMA: 10 },
  { id: 'knx-sa-12', category: 'knx', label: 'KNX-Schaltaktor 12-fach 16 A', widthTE: 12, channels: 12, channelCurrentA: 16, busLoadMA: 12 },
  { id: 'knx-ja-4', category: 'knx', label: 'KNX-Jalousieaktor 4-fach 230 V', widthTE: 4, channels: 4, channelCurrentA: 6, busLoadMA: 10 },
  { id: 'knx-ja-8', category: 'knx', label: 'KNX-Jalousieaktor 8-fach 230 V', widthTE: 8, channels: 8, channelCurrentA: 6, busLoadMA: 10 },
  { id: 'knx-da-4', category: 'knx', label: 'KNX-Universal-Dimmaktor 4-fach', widthTE: 8, channels: 4, busLoadMA: 10 },
  { id: 'knx-hz-6', category: 'knx', label: 'KNX-Heizungsaktor 6-fach 230 V', widthTE: 4, channels: 6, busLoadMA: 10 },
  { id: 'knx-be-8', category: 'knx', label: 'KNX-Binäreingang 8-fach 230 V', widthTE: 4, channels: 8, busLoadMA: 10, channelKind: 'eingang' },
  { id: 'knx-dali', category: 'knx', label: 'KNX-DALI-Gateway 2 Ausgänge', widthTE: 4, channels: 2, busLoadMA: 10, channelKind: 'bus' },
  { id: 'knx-logik', category: 'knx', label: 'KNX-Logik-/Visualisierungsserver', widthTE: 4, busLoadMA: 10 },

  // Herstellerneutrale Smart-Home-Steuerung
  { id: 'sh-zentrale', category: 'smarthome', label: 'Smart-Home-Zentrale', widthTE: 9 },
  { id: 'sh-relais-8', category: 'smarthome', label: 'Relais-Erweiterung 8-fach 16 A', widthTE: 4, channels: 8, channelCurrentA: 16 },
  { id: 'sh-dimmer-4', category: 'smarthome', label: 'Dimmer-Erweiterung 4-fach', widthTE: 4, channels: 4 },
  { id: 'sh-di-8', category: 'smarthome', label: 'Digitaleingang-Erweiterung 8-fach', widthTE: 2, channels: 8, channelKind: 'eingang' },
  { id: 'sh-ai-4', category: 'smarthome', label: 'Analogeingang-Erweiterung 4-fach', widthTE: 2, channels: 4, channelKind: 'eingang' },
  { id: 'sh-gw', category: 'smarthome', label: 'Bus-/Funk-Gateway', widthTE: 2 },
  { id: 'sh-nt-24', category: 'smarthome', label: 'Netzteil 24 V DC 2,5 A', widthTE: 4, designationPrefix: 'G' },
]

/**
 * Optionale Herstellerkataloge, getrennt vom neutralen Katalog und einzeln abschaltbar.
 * Maße und Kenndaten nach den Datenblättern der Hersteller (Stand 12/2026).
 */
export const VENDOR_CATALOGS: { vendor: string; devices: DeviceTemplate[] }[] = [
  {
    vendor: 'Loxone',
    devices: [
      { id: 'lox-miniserver', vendor: 'Loxone', category: 'smarthome', label: 'Loxone Miniserver', widthTE: 9, channels: 8, channelCurrentA: 10 },
      { id: 'lox-miniserver-compact', vendor: 'Loxone', category: 'smarthome', label: 'Loxone Miniserver Compact', widthTE: 6, channels: 2, channelCurrentA: 16 },
      { id: 'lox-relay-ext', vendor: 'Loxone', category: 'smarthome', label: 'Loxone Relay Extension (14 Relais)', widthTE: 9, channels: 14, channelCurrentA: 16 },
      { id: 'lox-dimmer-ext', vendor: 'Loxone', category: 'smarthome', label: 'Loxone Dimmer Extension (4 Kanäle)', widthTE: 9, channels: 4 },
      { id: 'lox-tree-ext', vendor: 'Loxone', category: 'smarthome', label: 'Loxone Tree Extension', widthTE: 2, channels: 2, channelKind: 'bus' },
      { id: 'lox-di-ext', vendor: 'Loxone', category: 'smarthome', label: 'Loxone DI Extension (20 Eingänge)', widthTE: 2, channels: 20, channelKind: 'eingang' },
      { id: 'lox-ai-ext', vendor: 'Loxone', category: 'smarthome', label: 'Loxone AI Extension (8 Eingänge)', widthTE: 2, channels: 8, channelKind: 'eingang' },
    ],
  },
]

export function findTemplate(id: string): DeviceTemplate | undefined {
  return CATALOG.find((t) => t.id === id) ?? VENDOR_CATALOGS.flatMap((c) => c.devices).find((t) => t.id === id)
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
    case 'zaehler':
      return `kWh ${spec.meterMeasurement === 'wandler' ? 'W/5A' : `${spec.ratedCurrentA ?? ''}A`}`
    case 'klemme':
      return /(\d+) Klemmen/.exec(spec.label)?.[0] ?? 'Klemme'
    case 'leerfeld':
      return ''
    case 'knx':
    case 'smarthome':
      if (spec.busSupplyMA) return `${spec.busSupplyMA} mA`
      if (spec.channels) return `${spec.channels}-fach${spec.channelCurrentA ? ` ${spec.channelCurrentA}A` : ''}`
      return spec.category === 'knx' ? 'KNX' : ''
  }
}
