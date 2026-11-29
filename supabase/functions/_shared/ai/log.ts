import type { SupabaseClient } from '../deps.ts'
import type { AIResult } from './types.ts'

type LogEntry = {
  userId: string
  fn: string
  provider: string
  model: string
  durationMs: number
  /** Prompt text and parameters. Never include image data. */
  request: unknown
  result?: AIResult<unknown>
  error?: { message: string; raw?: unknown }
}

/** Record one LLM call. Never throws: logging must not break the request. */
export async function logAICall(admin: SupabaseClient, e: LogEntry): Promise<void> {
  const { error } = await admin.from('ai_log').insert({
    user_id: e.userId,
    fn: e.fn,
    provider: e.result?.provider ?? e.provider,
    model: e.result?.model ?? e.model,
    input_tokens: e.result?.usage.inputTokens ?? null,
    output_tokens: e.result?.usage.outputTokens ?? null,
    duration_ms: e.durationMs,
    request: e.request,
    response: e.result?.raw ?? e.error?.raw ?? null,
    error: e.error?.message ?? null,
  })
  if (error) console.error('ai_log insert failed', error.message)
}
