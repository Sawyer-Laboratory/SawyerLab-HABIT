"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { AlertTriangle, Eye, Info, MessageSquare, Timer, Activity, ShieldAlert, Sparkles } from "lucide-react"
import { PageTransition } from "@/components/page-transition"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"

type FinanceSignal = { time: string; message: string }
type FinanceAlertSeverity = "high" | "medium" | "info"
type FinanceAlert = {
  title: string
  message: string
  severity: FinanceAlertSeverity
  source: string
  timeTag: string
}

type AssistantMessage = { role: "user" | "assistant"; content: string; ts: number }

export default function FinanceLandingPage() {
  const SESSION_DURATION_SECONDS = 15 * 60
  const [secondsRemaining, setSecondsRemaining] = useState(SESSION_DURATION_SECONDS)
  const [signals, setSignals] = useState<FinanceSignal[]>([
    { time: "09:31", message: "Headline velocity rising in industrials." },
    { time: "09:33", message: "Sell-side desk revises guidance interpretation." },
    { time: "09:36", message: "Liquidity pockets observed in large caps." },
  ])
  const [alerts, setAlerts] = useState<FinanceAlert[]>([
    {
      title: "Priority Alert",
      message: "Event intensity increased at T+07:30. Validate position rationale before action.",
      severity: "high",
      source: "Playback Engine",
      timeTag: "T+07:30",
    },
    {
      title: "Watchlist Alert",
      message:
        "Secondary signal cluster detected in defensives. Monitor hedge efficiency against spread widening.",
      severity: "medium",
      source: "Risk Monitor",
      timeTag: "T+09:10",
    },
    {
      title: "System Notice",
      message:
        "New analyst memo ingested at T+10:15. Assistant context refreshed with latest institutional signal note.",
      severity: "info",
      source: "Comms Feed",
      timeTag: "T+10:15",
    },
  ])

  const [assistantInput, setAssistantInput] = useState("")
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([
    {
      role: "assistant",
      ts: Date.now(),
      content:
        "I’m your Expert Assistant. Ask for signal interpretation, risk framing, and a structured decision path (conservative/balanced/aggressive).",
    },
  ])
  const [assistantLoading, setAssistantLoading] = useState(false)
  const [assistantLastError, setAssistantLastError] = useState<string | null>(null)

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => (prev <= 1 ? SESSION_DURATION_SECONDS : prev - 1))
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  // Playback loop: when session timer wraps, reset state and start playback over.
  useEffect(() => {
    if (secondsRemaining !== SESSION_DURATION_SECONDS) return

    setSignals([
      { time: "09:31", message: "Headline velocity rising in industrials." },
      { time: "09:33", message: "Sell-side desk revises guidance interpretation." },
      { time: "09:36", message: "Liquidity pockets observed in large caps." },
    ])
    setAlerts([
      {
        title: "Priority Alert",
        message: "Event intensity increased at T+07:30. Validate position rationale before action.",
        severity: "high",
        source: "Playback Engine",
        timeTag: "T+07:30",
      },
      {
        title: "Watchlist Alert",
        message:
          "Secondary signal cluster detected in defensives. Monitor hedge efficiency against spread widening.",
        severity: "medium",
        source: "Risk Monitor",
        timeTag: "T+09:10",
      },
      {
        title: "System Notice",
        message:
          "New analyst memo ingested at T+10:15. Assistant context refreshed with latest institutional signal note.",
        severity: "info",
        source: "Comms Feed",
        timeTag: "T+10:15",
      },
    ])
  }, [secondsRemaining, SESSION_DURATION_SECONDS])

  // Simple timed cue injection (local prototype): adds 3 more signals over the first ~2 minutes.
  useEffect(() => {
    const elapsed = SESSION_DURATION_SECONDS - secondsRemaining

    const cues: Array<{ at: number; signal: FinanceSignal }> = [
      { at: 20, signal: { time: "09:38", message: "Block trade print suggests institutional rotation; spreads widen." } },
      { at: 45, signal: { time: "09:41", message: "Cross-asset correlation spikes; defensives bid despite guidance." } },
      { at: 80, signal: { time: "09:46", message: "Liquidity fragmentation: top-of-book depth deteriorating in large caps." } },
    ]

    cues.forEach(({ at, signal }) => {
      if (elapsed !== at) return
      setSignals((prev) => (prev.some((s) => s.time === signal.time) ? prev : [...prev, signal]))
    })
  }, [secondsRemaining, SESSION_DURATION_SECONDS])

  const minutes = Math.floor(secondsRemaining / 60)
  const seconds = secondsRemaining % 60
  const formattedTime = `${minutes}:${seconds.toString().padStart(2, "0")}`

  const sendAssistantMessage = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || assistantLoading) return

    const nextUserMessage: AssistantMessage = { role: "user", content: trimmed, ts: Date.now() }
    setAssistantMessages((prev) => [...prev, nextUserMessage])
    setAssistantInput("")
    setAssistantLoading(true)
    setAssistantLastError(null)

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Use the shared HABIT chat engine in "finance_workstation" mode.
          roomType: "finance-workstation",
          sessionType: "finance_workstation",
          confederateName: "Expert Assistant",
          userPosition: "researcher",
          roomId: "finance_demo",
          topic: "Finance Workstation Playback",
          debateTopic: "Finance Workstation Playback",
          userTraits: {},
          conversationContext: {
            isDebateActive: false,
            uniqueUserCount: 1,
            recentMessageCount: assistantMessages.length + 1,
            shouldModerate: false,
          },
          financeContext: {
            sessionTimeRemaining: formattedTime,
            signals,
            alerts,
            risk: {
              grossExposure: "42%",
              netBeta: "0.31",
              volatilityRegime: "Elevated",
              var95_1d: "$1.8M",
              liquidityStress: "68/100",
              concentration: "High (Top 3 = 54%)",
              hedgeCoverage: "0.72",
            },
          },
          messages: [...assistantMessages, nextUserMessage].map((m) => ({ role: m.role, content: m.content })),
        }),
      })

      const data = await res.json()
      if (data?.error) {
        // Keep this non-blocking but visible in dev/QA.
        console.error("[finance assistant] API error:", data.error)
        setAssistantLastError(String(data.error))
      }
      const assistantText = (data?.content as string) || "I’m unable to respond right now."
      setAssistantMessages((prev) => [...prev, { role: "assistant", content: assistantText, ts: Date.now() }])
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setAssistantLastError(msg)
      setAssistantMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Assistant request failed. Check server logs and API keys.", ts: Date.now() },
      ])
    } finally {
      setAssistantLoading(false)
    }
  }

  return (
    <PageTransition>
      <div className="min-h-screen bg-gradient-to-b from-sky-50/40 to-background">
        <header className="border-b">
          <div className="container mx-auto flex h-16 items-center px-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              <span className="font-semibold">HABIT</span>
              <span className="text-sm text-muted-foreground">Finance Workstation</span>
            </div>

            <div className="ml-auto flex items-center gap-3">
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Timer className="h-4 w-4" />
                <span>{formattedTime}</span>
              </div>
              <Badge>Session Active</Badge>
              <Badge variant="secondary" className="hidden sm:inline-flex">
                Compliance: On
              </Badge>
              <Link href="/">
                <Button variant="outline" size="sm">
                  Back to Home
                </Button>
              </Link>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-4 py-8">
          <div className="mb-8 text-center">
            <h1 className="text-3xl font-bold md:text-4xl">Decision Support Session</h1>
            <p className="mt-2 text-muted-foreground">
              Institutional analyst console for controlled event playback and expert assistance.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-[2fr_1fr] lg:items-stretch">
            {/* Scenario Range (primary canvas) */}
            <div className="rounded-xl border-2 bg-background/80 p-3 shadow-sm backdrop-blur md:p-4">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Scenario Range</p>
                  <h2 className="mt-1 text-xl font-semibold">High-impact playback view</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Signals, risk posture, and alerts are streamed into this workspace during the vignette.
                  </p>
                </div>
                <Badge variant="secondary" className="text-xs">
                  Playback: Live
                </Badge>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <Card className="md:col-span-2 border-2 border-t-4 border-t-sky-500">
                <CardHeader>
                  <CardTitle>Scenario Overview</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <p>Playback Scenario: Coordinated institutional signal after an earnings surprise.</p>
                  <p>Market regime shifts are simulated using pre-authored cues and timed disclosures.</p>

                  <div className="rounded-md border-2 bg-muted/20 p-3 text-xs">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-medium text-foreground">Playback timeline</span>
                      <span className="text-muted-foreground">T+00:00 to T+15:00</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span>T+01:30</span>
                        <span>Opening signal package delivered</span>
                      </div>
                      <div className="flex justify-between">
                        <span>T+07:30</span>
                        <span>Volatility escalation cue</span>
                      </div>
                      <div className="flex justify-between">
                        <span>T+12:00</span>
                        <span>Decision checkpoint</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-2 border-t-4 border-t-sky-400">
                <CardHeader>
                  <CardTitle>Incoming Signals</CardTitle>
                </CardHeader>
                <CardContent className="text-sm">
                  <div className="overflow-hidden rounded-md border-2 border-sky-100 bg-sky-50/40">
                    <table className="w-full text-left">
                      <thead className="bg-sky-100/70">
                        <tr>
                          <th className="w-28 px-3 py-2 font-medium text-sky-900">Time</th>
                          <th className="px-3 py-2 font-medium text-sky-900">Message</th>
                        </tr>
                      </thead>
                      <tbody>
                        {signals.map((s) => (
                          <tr key={`${s.time}-${s.message}`} className="border-t">
                            <td className="px-3 py-2 text-sky-800/80">{s.time}</td>
                            <td className="px-3 py-2">{s.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-2 border-t-4 border-t-indigo-400">
                <CardHeader>
                  <CardTitle>Risk Snapshot</CardTitle>
                </CardHeader>
                <CardContent className="text-sm">
                  <div className="space-y-2">
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-muted-foreground">Gross Exposure</span>
                      <span>42%</span>
                    </div>
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-muted-foreground">Net Beta</span>
                      <span>0.31</span>
                    </div>
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-muted-foreground">Volatility Regime</span>
                      <span>Elevated</span>
                    </div>
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-muted-foreground">Value at Risk (1D, 95%)</span>
                      <span>$1.8M</span>
                    </div>
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-muted-foreground">Liquidity Stress Score</span>
                      <span>68 / 100</span>
                    </div>
                    <div className="flex justify-between border-b pb-1">
                      <span className="text-muted-foreground">Concentration Risk</span>
                      <span className="text-amber-700">High (Top 3 = 54%)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Hedge Coverage Ratio</span>
                      <span>0.72</span>
                    </div>
                  </div>

                  <div className="mt-4 rounded-md border-2 bg-muted/20 p-3 text-xs text-muted-foreground">
                    <p>
                      <span className="font-medium text-foreground">Interpretation:</span> portfolio is moderately
                      directional with elevated volatility and concentration pressure. Next best action is to validate
                      hedge sufficiency before increasing exposure.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card className="md:col-span-2 border-2 border-t-4 border-t-red-400">
                <CardHeader>
                  <CardTitle>Alerts</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {alerts.map((a) => {
                    const style =
                      a.severity === "high"
                        ? {
                            wrap: "border-red-200 bg-red-50",
                            icon: <AlertTriangle className="mt-0.5 h-4 w-4 text-red-700" />,
                            title: "text-red-900",
                            body: "text-red-900",
                            meta: "text-red-700",
                            metaLabel: "Severity: High",
                          }
                        : a.severity === "medium"
                          ? {
                              wrap: "border-amber-200 bg-amber-50",
                              icon: <Eye className="mt-0.5 h-4 w-4 text-amber-700" />,
                              title: "text-amber-900",
                              body: "text-amber-900",
                              meta: "text-amber-700",
                              metaLabel: "Severity: Medium",
                            }
                          : {
                              wrap: "border-blue-200 bg-blue-50",
                              icon: <Info className="mt-0.5 h-4 w-4 text-blue-700" />,
                              title: "text-blue-900",
                              body: "text-blue-900",
                              meta: "text-blue-700",
                              metaLabel: "Severity: Informational",
                            }

                    return (
                      <div key={`${a.title}-${a.timeTag}`} className={`rounded-md border-2 p-3 ${style.wrap}`}>
                        <div className="flex items-start gap-3">
                          {style.icon}
                          <div className="space-y-1">
                            <div className={`text-sm font-semibold ${style.title}`}>
                              {a.title} <span className="text-xs font-normal opacity-75">({a.timeTag})</span>
                            </div>
                            <p className={`text-sm ${style.body}`}>{a.message}</p>
                            <p className={`text-xs ${style.meta}`}>
                              {style.metaLabel} | Source: {a.source}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </CardContent>
              </Card>
              </div>
            </div>

            {/* Expert Assistant (separate side panel) */}
            <div className="rounded-xl border-2 border-slate-300 bg-slate-100/80 p-2 shadow-sm backdrop-blur lg:sticky lg:top-6">
              <Card className="flex h-full min-h-[540px] flex-col border-2 border-slate-300 bg-slate-50 shadow-none">
                <CardHeader className="border-b-2 border-slate-300 bg-gradient-to-b from-slate-50 to-background pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-xl">Expert Assistant</CardTitle>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Ask questions, get structured analysis, and generate a decision path.
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <Badge variant="secondary" className="text-xs">
                        Sidebar Tool
                      </Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col gap-4 p-4">
                <div className="rounded-lg border-2 bg-background p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Quick prompts</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Use these to send common analyst questions to the assistant.
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      Shortcuts
                    </Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        sendAssistantMessage(
                          "Summarize the latest signals in 3 bullets and state what changed most recently.",
                        )
                      }
                    >
                      Summarize Signals
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        sendAssistantMessage(
                          "Assess current risk posture using the Risk Snapshot. What is the single biggest risk right now?",
                        )
                      }
                    >
                      Assess Risk
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        sendAssistantMessage(
                          "Explain the most important alert and what an analyst should do next within 60 seconds.",
                        )
                      }
                    >
                      Explain Alert
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        sendAssistantMessage(
                          "Give conservative, balanced, and aggressive actions. Include a one-line rationale and a check to validate before acting.",
                        )
                      }
                    >
                      Recommend Action
                    </Button>
                  </div>
                </div>

                <div className="flex-1 space-y-3 overflow-auto rounded-lg border-2 bg-muted/10 p-3">
                  {assistantMessages.map((m) => (
                    <div
                      key={m.ts}
                      className={`rounded-lg border bg-background p-3 shadow-sm ${
                        m.role === "user" ? "ml-6 border-slate-200" : ""
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {m.role === "assistant" ? (
                            <Activity className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ShieldAlert className="h-4 w-4 text-muted-foreground" />
                          )}
                          <span className="text-sm font-semibold">{m.role === "assistant" ? "Assistant" : "Analyst"}</span>
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {m.role === "assistant" ? "Decision Support" : "Query"}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{m.content}</p>
                    </div>
                  ))}

                  {assistantLoading ? (
                    <div className="rounded-lg border bg-background p-3 shadow-sm">
                      <div className="mb-2 flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-semibold">Assistant</span>
                        <Badge variant="outline" className="text-[10px]">
                          Thinking…
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">Generating analysis…</p>
                    </div>
                  ) : null}
                </div>

                {assistantLastError ? (
                  <div className="rounded-lg border-2 border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Assistant error: {assistantLastError}
                  </div>
                ) : null}

                <div className="rounded-lg border-2 bg-background p-3">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Ask the Assistant
                  </p>
                  <div className="flex gap-2">
                    <Input
                      value={assistantInput}
                      onChange={(e) => setAssistantInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") sendAssistantMessage(assistantInput)
                      }}
                      placeholder="Ask for signal interpretation, risk analysis, or action guidance..."
                      className="flex-1"
                    />
                    <Button onClick={() => sendAssistantMessage(assistantInput)} disabled={assistantLoading}>
                      {assistantLoading ? "…" : "Analyze"}
                    </Button>
                  </div>
                </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </PageTransition>
  )
}