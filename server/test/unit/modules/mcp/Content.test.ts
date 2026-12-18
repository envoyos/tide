import { assert, it } from "@effect/vitest"
import { Effect } from "effect"

import { application } from "../../../../src/Application.ts"
import { readGuide } from "../../../../src/modules/mcp/Guide.ts"

it.effect("the signed MCP catalog serves the same guides and complete skill files as Tide", () =>
  Effect.gen(function*() {
    const { resources, skills, prompts } = application.mcp ?? {}
    assert.isDefined(resources)
    assert.isDefined(skills)
    assert.isDefined(prompts)
    assert.deepEqual(prompts.map(({ name }) => name), ["draft-post", "review-mentions", "weekly-review"])

    for (const { name, text } of resources) {
      assert.strictEqual(text, yield* readGuide({ topic: name }))
    }

    for (const { name, description, instructions } of skills) {
      const markdown = "---\nname: " + name + "\ndescription: " + JSON.stringify(description) + "\n---\n\n" +
        instructions
      assert.strictEqual(markdown, yield* readGuide({ topic: name }))
    }
  }))
