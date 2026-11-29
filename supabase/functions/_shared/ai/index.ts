import { ClaudeProvider } from './claude.ts'
import type { AIProvider } from './types.ts'

export * from './schemas.ts'
export * from './types.ts'
export { recentCorrections } from './corrections.ts'

function requireEnv(name: string): string {
  const v = Deno.env.get(name)
  if (!v) throw new Error(`Missing function secret ${name}`)
  return v
}

/** The configured provider. Provider and models come from function secrets only. */
export function getProvider(): AIProvider {
  const provider = requireEnv('AI_PROVIDER')
  const config = {
    apiKey: requireEnv('AI_API_KEY'),
    modelFast: requireEnv('AI_MODEL_FAST'),
    modelStrong: requireEnv('AI_MODEL_STRONG'),
  }
  switch (provider) {
    case 'anthropic':
      return new ClaudeProvider(config)
    // 'openai' | 'gemini' | 'xai': add an adapter here for the bake-off.
    default:
      throw new Error(`AI_PROVIDER "${provider}" has no adapter yet (supported: anthropic)`)
  }
}
