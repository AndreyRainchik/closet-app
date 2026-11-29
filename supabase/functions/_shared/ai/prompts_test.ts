import { assertStringIncludes } from 'jsr:@std/assert@1'
import { buildTagUserPrompt, TAG_SYSTEM_PROMPT } from './prompts.ts'

Deno.test('system prompt lists every warmth level', () => {
  for (const n of [1, 2, 3, 4, 5]) assertStringIncludes(TAG_SYSTEM_PROMPT, `  ${n} = `)
})

Deno.test('user prompt includes corrections', () => {
  const p = buildTagUserPrompt(true, [{ subject: 'Rain shell', changes: [{ field: 'waterproof', ai: false, user: true }] }])
  assertStringIncludes(p, 'Image 2')
  assertStringIncludes(p, 'Rain shell: waterproof false → true')
})
