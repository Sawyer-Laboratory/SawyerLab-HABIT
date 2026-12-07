/** Conference demo: only Enron whaling flow is exposed when enabled via env. */
export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true"
}

export function getEnronExitPath(): string {
  return isDemoMode() ? "/enron" : "/"
}

export function getEnronErrorPath(): string {
  return isDemoMode() ? "/enron" : "/rooms"
}
