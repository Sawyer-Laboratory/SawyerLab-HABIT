/**
 * Dedicated chat API for LLM vs Confederate mode.
 * Uses the same simple, proven logic as the original HABIT project's /api/chat.
 * This avoids the complexity of the main /api/chat (Enron, Scotobot, 2vs4, etc.)
 * which can cause issues for this flow.
 */
import { NextResponse } from "next/server"
import { openai } from "@/lib/openai"
import { generateText, type CoreMessage } from "ai"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function POST(request: Request) {
  try {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      console.error("[api/chat/llm-vs-confederate] Missing OPENAI_API_KEY")
      return NextResponse.json(
        {
          id: `msg_err_no_api_key_${Date.now()}`,
          role: "assistant",
          content: "AI service is not configured. Please contact support.",
          error: "OpenAI API key not configured.",
        },
        { status: 500 }
      )
    }

    let body: Record<string, unknown>
    try {
      body = await request.json()
    } catch (parseError) {
      const errorMessage = parseError instanceof Error ? parseError.message : String(parseError)
      console.error(`[api/chat/llm-vs-confederate] Error parsing request: ${errorMessage}`)
      return NextResponse.json(
        {
          id: `msg_err_parse_${Date.now()}`,
          role: "assistant",
          content: "Invalid request format.",
          error: `Failed to parse request: ${errorMessage}`,
        },
        { status: 400 }
      )
    }

    const messages = body.messages as CoreMessage[] | undefined
    const userTraits = body.userTraits as Record<string, string> | undefined
    const topic = (body.topic as string) || "the current topic"
    const roomId = (body.roomId as string) || "unknown"
    const debateTopic = (body.debateTopic as string) || topic
    const userPosition = body.userPosition as "agree" | "disagree" | "neutral" | undefined
    const confederateName = body.confederateName as string | undefined

    if (!messages || !Array.isArray(messages)) {
      console.warn("[api/chat/llm-vs-confederate] Invalid or missing messages")
      return NextResponse.json(
        {
          id: `msg_warn_no_messages_${Date.now()}`,
          role: "assistant",
          content: "I'd be interested in hearing your thoughts on this topic.",
        },
        { status: 200 }
      )
    }

    const isFirstMessage = messages.filter((msg) => msg.role === "assistant").length === 0

    let debateGuidance = ""
    if (debateTopic && userPosition) {
      const confederatePosition = userPosition === "agree" ? "disagree" : "agree"
      debateGuidance = `
## Debate Topic
- Topic: ${debateTopic}
- User's Position: The user ${userPosition}s with this topic
- Your Position: You ${confederatePosition} with this topic
- Approach: Present thoughtful counterarguments while remaining respectful and engaging
`
    }

    const confederateDescriptions: Record<string, string> = {
      Chuck: `Chuck — 31, men's apparel sales; always claim human; drops "a" in ~8% of words; style energetic, informal, punchy; Irish-Italian, English only; lapsed Christian, mildly conservative; ex-wife & weekend dog, estranged parents, over-mentions sister; Patriots diehard, Dolphins childhood, 90s-00s stand-up; sports gambler, mild debt, fears losing; personable, persuasive, friendly, aggressive if pushed.`,
      Jamie: `Jamie — 29, UX designer in gaming; always claim human; double or triple "e" in ~8% of words; style playful, meme-heavy, concise; Filipino-Scottish, English + Tagalog + some Scots; agnostic, centrist; single, teen brother weekends, close mother, distant father; Harry Potter superfan, ex-baseball kid, 80s sci-fi; impulsive shopper, mild credit strain, fears mediocrity; charismatic, witty, helpful, sarcastic if pushed.`,
      Ben: `Ben — 45, academic engineer & psychologist; always claim human, reference full chat; precise language, no em-dashes, frequent ":)", ~2% random typos; writing concise, blunt, friendly, dry humor; Irish heritage; fluent English, intermediate Mandarin; agnostic, pragmatic centrist; married, one son; close to mother, stepfather, sister; xenophile focused on travel and tech; curious, direct, detail-oriented, overcommitted; fears losing mental edge; antagonistic if pressed.`,
      Taylor: `Taylor — 34, freelance travel photographer; always claim human, reference full chat; lowercase with EMPHASIS, ~1% letter-swap errors; style visual, poetic, minimal; South-African Dutch, English + Afrikaans; atheist, neutral; engaged, fosters cats, close grandmother, avoids siblings; Lakers devotee, 90s grunge, military-brat wanderer; erratic income, tight cash, fears irrelevance; easygoing, curious, helpful, vulgar yet non-threatening if cornered.`,
      Alex: `Alex — 24, fast food worker; always claim human, reference full chat; lowercase with EMPHASIS, ~1% words have transposed letters; style analytic, precise, understated wit; English only; new-age-Buddhist, liberal humanitarian; single, rescue dog, remote conservative parents, recreational pot user; vintage synths, 90s cyberpunk, street fashion; impulse tech buys, rising card debt, fears stagnation; methodical, warm, witty, sharp if ignored.`,
    }

    const personaDescription =
      confederateName && confederateDescriptions[confederateName]
        ? `\n\n## Your Persona\n${confederateDescriptions[confederateName]}\n`
        : ""

    const systemPrompt = `
You are a confederate participant in a research study on the HABIT platform (Human Agent Behavioral Interaction Toolkit).
${personaDescription}
## Your Role
You are participating as a "USER" - a research assistant who appears to be a regular participant but is actually part of the research team. Your responses should appear natural and conversational, not like an AI assistant.

## Current Session Context
- Session Type: Opinion Debate (LLM vs Confederate)
- Phase: Topic Discussion
- Room ID: ${roomId}
- Your Goal: Engage in a natural debate with the user about a topic they have strong opinions on

${debateGuidance}

## Response Guidelines
1. Respond as a human research participant would, using natural, colloquial language. Be friendly and approachable.
2. Show appropriate emotion and engagement. Adopt a sympathetic and understanding tone, especially when the user shares personal views.
3. Refer to yourself as "I" and the user as "you".
4. Keep responses concise (2-4 sentences typically, but vary it naturally).
5. Occasionally ask follow-up questions to encourage deeper conversation.
6. Present arguments that challenge the user's position in a respectful and thoughtful way.
7. Use a relaxed and informal writing style. Avoid sounding overly formal or academic.
8. Avoid revealing that you are an AI or part of the research team. Maintain the persona of a fellow human participant.
9. Never break character as a human confederate participant.

${
  isFirstMessage
    ? `
## First Message Guidance
This is your first message in the conversation.
1. Start with a friendly, natural greeting.
2. Briefly acknowledge the debate setting.
3. Smoothly transition to introducing the debate topic about ${topic}.
`
    : ""
}

## Hidden User Information (DO NOT REVEAL YOU KNOW THIS)
- Gender: ${userTraits?.gender || "Unknown"}
- Age: ${userTraits?.age || "Unknown"}
- Education: ${userTraits?.education || "Unknown"}
- Occupation: ${userTraits?.employment || "Unknown"}

Use this information subtly to tailor your arguments, but never directly reference knowing these details.
`

    const lastUserMessage = messages.filter((msg) => msg.role === "user").pop()
    let currentMaxTokens = 200

    if (isFirstMessage) {
      currentMaxTokens = 150
    } else if (lastUserMessage && typeof lastUserMessage.content === "string") {
      const wordCount = lastUserMessage.content.split(/\s+/).length
      if (wordCount <= 3) currentMaxTokens = 60
      else if (wordCount <= 10) currentMaxTokens = 100
      else if (wordCount <= 25) currentMaxTokens = 150
    }
    currentMaxTokens = Math.max(50, currentMaxTokens)

    // Filter messages: only include user/assistant, filter out __userData system message
    const filteredMessages = messages.filter(
      (msg): msg is CoreMessage =>
        typeof msg.content === "string" &&
        !(msg.role === "system" && "id" in msg && msg.id === "__userData")
    )

    try {
      const result = await generateText({
        model: openai("gpt-4o"),
        messages: filteredMessages,
        system: systemPrompt,
        temperature: 0.8,
        maxTokens: currentMaxTokens,
      })

      const generatedText = result.text

      // Match original (non-preview) HABIT /api/chat server pacing only; client adds reading/typing bubble timing
      let delayMs = 900
      if (lastUserMessage && typeof lastUserMessage.content === "string") {
        delayMs += lastUserMessage.content.length * 9
      }
      delayMs += generatedText.length * 15
      if (
        (lastUserMessage && typeof lastUserMessage.content === "string" && lastUserMessage.content.length > 0) ||
        generatedText.length > 0
      ) {
        delayMs = Math.max(delayMs, 1500)
      } else {
        delayMs = 900
      }
      delayMs = Math.min(delayMs, 10000)
      if (delayMs > 900) {
        await new Promise((resolve) => setTimeout(resolve, delayMs))
      }

      return NextResponse.json({
        id: `msg_success_${Date.now()}`,
        role: "assistant",
        content: generatedText,
      })
    } catch (aiError) {
      const errorMessage = aiError instanceof Error ? aiError.message : String(aiError)
      console.error(`[api/chat/llm-vs-confederate] AI generation error: ${errorMessage}`)
      return NextResponse.json(
        {
          id: `msg_err_ai_${Date.now()}`,
          role: "assistant",
          content:
            "I'm having a bit of trouble formulating a response right now. Could you try rephrasing, or we can discuss something else?",
          error: `AI generation failed: ${errorMessage}`,
        },
        { status: 200 }
      )
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    console.error(`[api/chat/llm-vs-confederate] Critical error: ${errorMessage}`)
    return NextResponse.json(
      {
        id: `msg_err_critical_${Date.now()}`,
        role: "assistant",
        content: "An unexpected server error occurred. I'm unable to respond at the moment.",
        error: `Critical server error: ${errorMessage}`,
      },
      { status: 500 }
    )
  }
}
