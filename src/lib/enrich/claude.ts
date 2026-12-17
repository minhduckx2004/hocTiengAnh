import "server-only"

import Anthropic from "@anthropic-ai/sdk"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import type { z } from "zod"

import { AiResponseSchema, ZhResponseSchema, type AiEntry, type ZhEntry } from "./schema"
import { buildUserMessage, SYSTEM_PROMPT, SYSTEM_PROMPT_ZH } from "./prompt"

export const ENRICH_MODEL = "claude-haiku-5-5"

let client: Anthropic | null = null
export function getClient() {
  // Đọc ANTHROPIC_API_KEY từ biến môi trường (chỉ có ở server)
  client ??= new Anthropic()
  return client
}

export class EnrichError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message)
  }
}

type Item = { term: string; hint: string }

/** Tra từ tiếng Anh. */
export async function enrichWithClaude(items: Item[]): Promise<AiEntry[]> {
  const output = await runParse(SYSTEM_PROMPT, items, AiResponseSchema)
  return output.entries
}

/** Tra từ tiếng Trung. */
export async function enrichChineseWithClaude(items: Item[]): Promise<ZhEntry[]> {
  const output = await runParse(SYSTEM_PROMPT_ZH, items, ZhResponseSchema)
  return output.entries
}

async function runParse<S extends z.ZodType>(system: string, items: Item[], schema: S): Promise<z.infer<S>> {
  return parseWithClaude({ system, content: buildUserMessage(items), schema, tag: "enrich" })
}

/** Gọi Claude trả về JSON theo schema; lỗi được đổi sang EnrichError có thông báo tiếng Việt. */
export async function parseWithClaude<S extends z.ZodType>({
  system,
  content,
  schema,
  maxTokens = 16000,
  tag,
}: {
  system: string
  content: string | Anthropic.ContentBlockParam[]
  schema: S
  maxTokens?: number
  tag: string
}): Promise<z.infer<S>> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new EnrichError("Chưa cấu hình ANTHROPIC_API_KEY trên server.", 500)
  }

  try {
    const response = await getClient().messages.parse({
      model: ENRICH_MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content }],
      output_config: {
        effort: "low",
        format: zodOutputFormat(schema),
      },
    })

    if (response.stop_reason === "refusal") {
      throw new EnrichError("AI từ chối xử lý nội dung này. Thử bỏ bớt phần nhạy cảm rồi gửi lại.", 422)
    }
    if (response.stop_reason === "max_tokens") {
      throw new EnrichError("Kết quả quá dài. Hãy thử lại với ít nội dung hơn.", 422)
    }
    if (!response.parsed_output) {
      throw new EnrichError("AI trả về dữ liệu không hợp lệ, hãy thử lại.", 502)
    }
    return response.parsed_output as z.infer<S>
  } catch (error) {
    throw claudeError(error, tag)
  }
}

/** Đổi lỗi khi gọi Claude sang EnrichError có thông báo tiếng Việt (ghi log chi tiết cho chủ web). */
export function claudeError(error: unknown, tag: string): EnrichError {
  if (error instanceof EnrichError) return error
  if (error instanceof Anthropic.AuthenticationError) return new EnrichError("API key của Claude không hợp lệ.", 500)
  if (error instanceof Anthropic.PermissionDeniedError) return new EnrichError("API key không có quyền dùng model này.", 500)
  if (error instanceof Anthropic.RateLimitError) {
    return new EnrichError("AI đang quá tải hoặc hết hạn mức, thử lại sau ít phút.", 429)
  }
  if (error instanceof Anthropic.BadRequestError) {
    // Thường do hết credit, file hỏng hoặc request sai
    console.error(`[${tag}] bad request:`, error.message)
    return new EnrichError("Yêu cầu tới AI bị từ chối (file không đọc được hoặc tài khoản hết credit).", 502)
  }
  if (error instanceof Anthropic.APIError) {
    console.error(`[${tag}] API error`, error.status, error.message)
    return new EnrichError("Không gọi được AI, thử lại sau.", 502)
  }
  console.error(`[${tag}] unexpected`, error)
  return new EnrichError("Có lỗi khi gọi AI, thử lại sau.", 500)
}
