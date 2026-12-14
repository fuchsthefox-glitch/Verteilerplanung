/**
 * Herstellerneutrales Datenmodell für Elektro-Verteiler.
 *
 * Aufbau: Verteiler → Felder → Reihen (Hutschienen) → Reiheneinbaugeräte.
 * Positionen und Breiten werden in Teilungseinheiten (TE, 1 TE = 17,5 mm
 * nach DIN 43880) angegeben. Alle Kenndaten sind generisch, es gibt keine
 * Hersteller- oder Artikelbezüge.
 */

import type { TerminalKind } from './terminalTypes'

export type DeviceCategory =
  | 'hauptschalter'
  | 'ls'
  | 'rcd'
  | 'rcbo'
  | 'uess'
  | 'schuetz'
  | 'zaehler'
  | 'klemme'
  | 'leerfeld'
  | 'knx'
  | 'smarthome'

/** Polzahl, wie sie auf dem Gerät steht (N = mitgeschalteter Neutralleiter). */
export type PoleConfig = '1' | '1+N' | '2' | '3' | '3+N' | '4'

/** Auslösecharakteristik von LS-Schaltern (DIN EN 60898-1). */
export type TripCharacteristic = 'B' | 'C' | 'D'

/** Fehlerstrom-Typ (DIN EN 61008 / 61009 / 62423). */
export type RcdType = 'AC' | 'A' | 'F' | 'B'

/** Prüfklasse von Überspannungs-Schutzeinrichtungen (DIN EN 61643-11). */
export type SpdClass = 'T1' | 'T2' | 'T1+T2' | 'T3'

/** Außenleiter. */
export type Phase = 'L1' | 'L2' | 'L3'

/** Referenz-Verlegeart nach DIN VDE 0298-4 / DIN VDE 0100-520. */
export type InstallationMethod = 'A1' | 'A2' | 'B1' | 'B2' | 'C' | 'E'

/** Netzsystem nach DIN VDE 0100-100. */
export type NetworkSystem = 'TN-S' | 'TN-C-S' | 'TT'

/** Generische technische Kenndaten eines Reiheneinbaugeräts. */
export interface DeviceSpec {
  category: DeviceCategory
  label: string
  widthTE: number
  poles?: PoleConfig
  /** Bemessungsstrom In in A. */
  ratedCurrentA?: number
  characteristic?: TripCharacteristic
  /** Bemessungsschaltvermögen Icn in kA. */
  breakingCapacityKA?: number
  /** Bemessungsdifferenzstrom IΔn in mA. */
  residualCurrentMA?: number
  rcdType?: RcdType
  spdClass?: SpdClass
  /** Anzahl Kanäle (Aktoren, Eingänge, Erweiterungen). */
  channels?: number
  /** Art der Kanäle: Ausgänge schalten Stromkreise, Eingänge und Busanschlüsse nicht. Standard: Ausgang. */
  channelKind?: 'ausgang' | 'eingang' | 'bus'
  /** Schaltstrom je Kanal in A. */
  channelCurrentA?: number
  /** Stromaufnahme aus dem KNX-Bus in mA. */
  busLoadMA?: number
  /** Ausgangsstrom einer KNX-Spannungsversorgung in mA. */
  busSupplyMA?: number
  /** Abweichender Kennbuchstabe für das BMK, z. B. "G" für Spannungsversorgungen. */
  designationPrefix?: string
  /** Zähler: direkte Messung oder über Stromwandler (…/5 A). */
  meterMeasurement?: 'direkt' | 'wandler'
  /** Zähler: einphasig oder Drehstrom. */
  meterPhases?: 1 | 3
  /** Hersteller, nur bei Einträgen aus Herstellerkatalogen. */
  vendor?: string
}

/** Eintrag im Gerätekatalog. */
export interface DeviceTemplate extends DeviceSpec {
  id: string
}

/**
 * Stromkreisdaten eines Geräts. Grundlage für spätere VDE-Prüfungen
 * (z. B. Leitungsschutz nach DIN VDE 0100-430, Spannungsfall nach -520).
 */
export interface Circuit {
  description: string
  /** Leitungstyp, z. B. "NYM-J". */
  cableType?: string
  cableCrossSectionMm2?: number
  cableLengthM?: number
  /** Verlegeart, Standard C (direkt auf/in der Wand). */
  installationMethod?: InstallationMethod
}

/** Ein im Verteiler gesetztes Gerät. */
export interface PlacedDevice {
  id: string
  /** Katalogeintrag, aus dem das Gerät erzeugt wurde. */
  templateId: string
  /** Kopie der Kenndaten, damit Katalogänderungen bestehende Pläne nicht verändern. */
  spec: DeviceSpec
  /** Erste belegte TE in der Reihe, 0-basiert. */
  startTE: number
  /** Betriebsmittelkennzeichen, z. B. "-F1". */
  designation: string
  /** BMK von Hand vergeben: wird bei der automatischen Nummerierung nicht überschrieben. */
  designationManual?: boolean
  circuit: Circuit
  /** Vorgeschaltetes Gerät (Hauptschalter oder RCD). Fehlt es, wird es automatisch bestimmt. */
  feedFromId?: string
  /** Außenleiter bei einphasigen Geräten. Fehlt er, wird er automatisch verteilt. */
  phase?: Phase
  /** Aktorkanäle, über die der Stromkreis geschaltet wird (ein LS kann mehrere Kanäle versorgen). */
  controlledBy?: ControlRef[]
  /** Klemmleiste aus dem Klemmenplan, die dieses Gerät im Aufbau darstellt. */
  stripKey?: string
}

export interface ControlRef {
  /** PlacedDevice.id des Aktors. */
  deviceId: string
  /** Kanal, 1-basiert. */
  channel: number
  /** Verbraucher an diesem Kanal, z. B. "Licht Küche". */
  description?: string
}

/** Eine Hutschiene mit fester Breite in TE. */
export interface Row {
  id: string
  widthTE: number
  devices: PlacedDevice[]
}

/** Ein Verteilerfeld mit übereinander liegenden Reihen. */
export interface Field {
  id: string
  name: string
  rows: Row[]
}

export interface Distribution {
  schemaVersion: 1
  id: string
  name: string
  fields: Field[]
  /** Netzsystem der Einspeisung, Standard TN-S. */
  network?: NetworkSystem
  /** Änderungen am automatisch erzeugten Klemmenplan. */
  terminals?: TerminalEdits
}

/** Bearbeitungen des Klemmenplans; die Grundbelegung wird immer aus dem Verteiler erzeugt. */
export interface TerminalEdits {
  /** Geänderte oder entfernte automatische Klemmen, Schlüssel = Klemmenschlüssel. */
  changed?: Record<string, TerminalPatch & { removed?: boolean }>
  /** Von Hand hinzugefügte Klemmen. */
  extra?: ExtraTerminal[]
  bridges?: TerminalBridge[]
}

export interface TerminalPatch {
  /** Klemmenbezeichnung, Standard: fortlaufende Nummer. */
  label?: string
  /** Leiter, z. B. "L1", "N", "PE". */
  conductor?: string
  /** Ziel außen (Verbraucher, Leitung). */
  target?: string
  /** Klemmentyp, Standard nach Leiter (PE, N-Trennklemme, Durchgangsklemme). */
  kind?: TerminalKind
  /** Querschnitt in mm², Standard aus der Absicherung. */
  crossSectionMm2?: number
}

export interface ExtraTerminal extends TerminalPatch {
  key: string
  stripKey: string
  /** Steht hinter dieser Klemme; fehlt sie, am Ende der Leiste. */
  afterKey?: string
}

/** Brücke über zwei oder mehr Klemmen einer Leiste. */
export interface TerminalBridge {
  id: string
  stripKey: string
  keys: string[]
}

/** Zielposition für ein Gerät. */
export interface SlotRef {
  fieldId: string
  rowId: string
  startTE: number
}
