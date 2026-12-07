"use client"

import { useCallback, useEffect, useState } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  DEMO_SKIP_GATES_EVENT,
  getDemoSkipGates,
  setDemoSkipGates,
} from "@/lib/demo-skip-gates"

export function DemoFlowControls() {
  const [skipGates, setSkipGates] = useState(false)

  const syncFromStorage = useCallback(() => {
    setSkipGates(getDemoSkipGates())
  }, [])

  useEffect(() => {
    syncFromStorage()
    window.addEventListener(DEMO_SKIP_GATES_EVENT, syncFromStorage)
    return () => window.removeEventListener(DEMO_SKIP_GATES_EVENT, syncFromStorage)
  }, [syncFromStorage])

  if (process.env.NODE_ENV !== "development") {
    return null
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-xs rounded-lg border bg-background/95 p-3 text-xs shadow-md backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <p className="mb-2 font-semibold text-foreground">Dev: signup flow</p>
      <div className="flex items-center gap-2">
        <Checkbox
          id="habit-demo-skip-gates"
          checked={skipGates}
          onCheckedChange={(v) => setDemoSkipGates(v === true)}
        />
        <Label htmlFor="habit-demo-skip-gates" className="cursor-pointer font-normal leading-snug">
          Skip email verify + consent (go straight to pre-survey)
        </Label>
      </div>
    </div>
  )
}
