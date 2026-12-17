/**
 * Translate Effect AI prompts and tool proposals at the application boundary.
 * @stability unstable
 * @since 0.0.1
 */
import { type Generation, type Intelligence, Prompt, type ServiceError } from "@envoyos/sdk/Intelligence"
import { Context, Effect, Layer, Schema, Stream } from "effect"
import { AiError, LanguageModel, type Response, Tool } from "effect/ai"
import { randomUUID } from "node:crypto"

/**
 * The host key of one logical model call. The host deduplicates by key, so every retry of a call sends the same one.
 * Unset, each request gets its own key.
 *
 * @stability unstable
 * @category references
 * @since 0.1.0
 */
export const CallKey = Context.Reference<string | undefined>("@envoyos/tide-server/CallKey", {
  defaultValue: () => undefined
})

function failure(error: ServiceError) {
  return AiError.make({
    module: "Intelligence",
    method: error.reason === "Budget" ? "budget" : "generate",
    // The host refused before dispatch: the only reason a retry may follow.
    reason: error.reason === "Limited" && error.charge === "uncharged"
      ? new AiError.RateLimitError({})
      : new AiError.InvalidRequestError({ description: error.reason })
  })
}

function finish(result: typeof Generation.Type): Response.FinishPartEncoded {
  const usage = result.usage

  return {
    type: "finish",
    reason: result.tools.length ? "tool-calls" : "stop",
    metadata: {
      model: result.model,
      charge: result.charge,
      receipt: result.id,
      costMicros: result.cost ?? result.reserved
    },
    usage: {
      inputTokens: { total: usage?.input, cacheRead: usage?.cached, cacheWrite: usage?.cacheWrite },
      outputTokens: { total: usage?.output, reasoning: usage?.reasoning }
    }
  }
}

type Assignment = NonNullable<typeof Prompt.Type["assignment"]>

const prepare = Effect.fnUntraced(
  function*(role: string, assignment: Assignment, options: LanguageModel.ProviderOptions) {
    const key = (yield* CallKey) ?? randomUUID()
    return yield* Effect.try({
      try: () => {
        const system: Array<string> = []
        const turns = []
        let image: typeof Prompt.Type["image"]

        for (const message of options.prompt.content) {
          if (message.role === "system") {
            system.push(message.content)
            continue
          }

          const content = []
          for (const part of message.content) {
            if (part.type === "file") {
              if (image || part.data instanceof URL) throw new TypeError("Expected one inline screenshot")

              image = Schema.decodeUnknownSync(Prompt.fields.image)({
                mime: part.mediaType,
                base64: typeof part.data === "string" ? part.data : Buffer.from(part.data).toString("base64")
              })
            } else if (part.type === "text") {
              content.push({ type: "text", text: part.text })
            } else if (part.type === "tool-call") {
              content.push({ type: part.type, id: part.id, name: part.name, params: part.params })
            } else if (part.type === "tool-result") {
              content.push({
                type: part.type,
                id: part.id,
                name: part.name,
                result: part.result,
                failed: part.isFailure
              })
            }
          }
          turns.push({ role: message.role, content })
        }

        const tools = options.tools.map((tool) => ({
          name: tool.name,
          description: Tool.getDescription(tool) ?? "",
          input: Tool.getJsonSchema(tool)
        }))
        const plain = turns.length === 1 && turns[0]?.content.length === 1 ? turns[0].content[0] : undefined
        const prompt = Schema.decodeUnknownSync(Prompt)({
          key,
          role,
          assignment,
          privacy: "confidential",
          input: plain?.type === "text" ? plain.text : JSON.stringify(turns),
          ...(system.length ? { system: system.join("\n\n") } : {}),
          ...(image ? { image } : {}),
          ...(tools.length ? { tools } : {})
        })
        const schema = options.responseFormat.type === "json"
          ? Schema.decodeUnknownSync(Schema.JsonObject)(Tool.getJsonSchemaFromSchema(options.responseFormat.schema))
          : undefined

        return { prompt, schema }
      },
      catch: () => AiError.make({
        module: "Intelligence",
        method: "prepare",
        reason: new AiError.InvalidRequestError({ description: "Unsupported model input" })
      })
    })
  }
)

/**
 * The SDK owns reservations. Only completed proposals may invoke Tide tools.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export function gateway(service: Intelligence["Service"], role: string, assignment: Assignment) {
  return Layer.effect(
    LanguageModel.LanguageModel,
    LanguageModel.make({
      generateText: Effect.fnUntraced(function*(options) {
        const { prompt, schema } = yield* prepare(role, assignment, options)
        const result = yield* service.generate(prompt, schema).pipe(Effect.mapError(failure))

        if (schema && result.object === undefined) {
          return yield* AiError.make({
            module: "Intelligence",
            method: "generate",
            reason: new AiError.InvalidResponseError({ description: "No structured response" })
          })
        }

        return [
          { type: "text", text: schema ? JSON.stringify(result.object) : result.text },
          finish(result)
        ] satisfies Array<Response.PartEncoded>
      }),
      streamText: (options) => Stream.unwrap(Effect.gen(function*() {
        const { prompt } = yield* prepare(role, assignment, options)
        let writing = false

        return service.stream(prompt).pipe(
          Stream.mapError(failure),
          Stream.map((frame): Array<Response.StreamPartEncoded> => {
            switch (frame.type) {
              case "started":
                return [{ type: "response-metadata", id: frame.id, modelId: frame.profile }]
              case "text": {
                const start = !writing
                writing = true
                const parts: Array<Response.StreamPartEncoded> = []
                if (start) parts.push({ type: "text-start", id: prompt.key })
                parts.push({ type: "text-delta", id: prompt.key, delta: frame.text })

                return parts
              }
              case "tool":
                return []
              case "completed": {
                const parts: Array<Response.StreamPartEncoded> = []
                if (writing) parts.push({ type: "text-end", id: prompt.key })

                for (const proposal of frame.result.tools) {
                  parts.push({ type: "tool-call", id: proposal.id, name: proposal.name, params: proposal.input })
                }

                parts.push(finish(frame.result))
                return parts
              }
            }
          }),
          Stream.flattenIterable
        )
      }))
    })
  )
}
