import { Anthropic, zodOutputFormat } from '../deps.ts'
import { buildRankUserPrompt, buildTagUserPrompt, RANK_SYSTEM_PROMPT, TAG_SYSTEM_PROMPT } from './prompts.ts'
import { type ItemTags, ItemTagsWireSchema, normalizeTags, type RankResponse, RankResponseSchema } from './schemas.ts'
import { type AIProvider, AIResponseError, type AIResult, type ImageInput, type RankInput, type TagItemInput } from './types.ts'

type ClaudeConfig = { apiKey: string; modelFast: string; modelStrong: string }

const image = (img: ImageInput): Anthropic.ImageBlockParam => ({
  type: 'image',
  source: { type: 'base64', media_type: img.mediaType, data: img.data },
})

export class ClaudeProvider implements AIProvider {
  readonly name = 'anthropic'
  private client: Anthropic

  constructor(private config: ClaudeConfig) {
    this.client = new Anthropic({ apiKey: config.apiKey })
  }

  async tagItem(input: TagItemInput): Promise<AIResult<ItemTags>> {
    const model = this.config.modelFast
    const content: Anthropic.ContentBlockParam[] = [image(input.photo)]
    if (input.cutout) content.push(image(input.cutout))
    content.push({
      type: 'text',
      text: buildTagUserPrompt({ hasCutout: Boolean(input.cutout), corrections: input.corrections, product: input.product }),
    })

    const response = await this.client.messages.parse({
      model,
      max_tokens: 4000,
      system: TAG_SYSTEM_PROMPT,
      output_config: { effort: 'low', format: zodOutputFormat(ItemTagsWireSchema) },
      messages: [{ role: 'user', content }],
    })

    if (response.stop_reason === 'refusal') {
      throw new AIResponseError(`Model declined (${response.stop_details?.category ?? 'no category'})`, response)
    }
    if (response.stop_reason === 'max_tokens') throw new AIResponseError('Response truncated at max_tokens', response)
    if (!response.parsed_output) throw new AIResponseError('No structured output in response', response)

    return {
      value: normalizeTags(response.parsed_output),
      provider: this.name,
      model: response.model,
      usage: { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens },
      raw: response,
    }
  }

  async rankOutfits(input: RankInput): Promise<AIResult<RankResponse>> {
    const response = await this.client.messages.parse({
      model: this.config.modelStrong,
      max_tokens: 8000,
      system: RANK_SYSTEM_PROMPT,
      output_config: { effort: 'medium', format: zodOutputFormat(RankResponseSchema) },
      messages: [{ role: 'user', content: buildRankUserPrompt(input) }],
    })
    if (response.stop_reason === 'refusal') {
      throw new AIResponseError(`Model declined (${response.stop_details?.category ?? 'no category'})`, response)
    }
    if (response.stop_reason === 'max_tokens') throw new AIResponseError('Response truncated at max_tokens', response)
    if (!response.parsed_output) throw new AIResponseError('No structured output in response', response)
    return {
      value: response.parsed_output,
      provider: this.name,
      model: response.model,
      usage: { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens },
      raw: response,
    }
  }
}
