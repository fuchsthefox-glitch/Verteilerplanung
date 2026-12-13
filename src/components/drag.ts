import type { DeviceTemplate } from '../model/types'

/** Was gerade gezogen wird: ein Katalogeintrag oder ein bereits gesetztes Gerät. */
export type DragPayload =
  | { kind: 'template'; template: DeviceTemplate; grabTE: 0 }
  | { kind: 'device'; deviceId: string; widthTE: number; grabTE: number }

/** Darstellungsbreite einer TE in Pixeln. */
export const TE_PX = 36
