import { createOpenAI } from "@ai-sdk/openai"

const DEFAULT_OPENAI_API_BASE = "https://api.openai.com/v1"

/** Normalized OpenAI-compatible API base (no trailing slash). */
export function getOpenAIBaseURL(): string {
  const raw = process.env.OPENAI_API_BASE?.trim()
  if (!raw) return DEFAULT_OPENAI_API_BASE
  return raw.replace(/\/$/, "")
}

/** For raw fetch() to the OpenAI-compatible chat completions endpoint. */
export function getOpenAIChatCompletionsUrl(): string {
  return `${getOpenAIBaseURL()}/chat/completions`
}

export const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: getOpenAIBaseURL(),
})
