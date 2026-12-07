const STORAGE_KEY = "habit_demo_skip_gates"

export const DEMO_SKIP_GATES_EVENT = "habit-demo-skip-gates-changed"

export function getDemoSkipGates(): boolean {
  if (typeof window === "undefined") return false
  return localStorage.getItem(STORAGE_KEY) === "1"
}

export function setDemoSkipGates(enabled: boolean): void {
  if (typeof window === "undefined") return
  if (enabled) {
    localStorage.setItem(STORAGE_KEY, "1")
  } else {
    localStorage.removeItem(STORAGE_KEY)
  }
  window.dispatchEvent(new Event(DEMO_SKIP_GATES_EVENT))
}

/** True when verify + consent should be skipped (dev only; flag is ignored in production). */
export function isDemoSkipGatesActive(): boolean {
  if (process.env.NODE_ENV !== "development") return false
  return getDemoSkipGates()
}
