import { createProject, toProject, type Project } from './model/project'

const KEY = 'verteilerplanung:projekt'
/** Speicherort der Version 1 (ein einzelner Verteiler). */
const LEGACY_KEY = 'verteilerplanung:aktuell'

function read(key: string): Project | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? toProject(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function loadProject(): Project {
  return read(KEY) ?? read(LEGACY_KEY) ?? createProject()
}

export function saveProject(project: Project): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(project))
  } catch {
    // Speicher voll oder nicht verfügbar
  }
}
