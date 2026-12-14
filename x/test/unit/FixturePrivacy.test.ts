import { assert, describe, it } from "@effect/vitest"
import { readdirSync, readFileSync, statSync } from "node:fs"
import * as Path from "node:path"
import { anonymize } from "../privacy/Anonymizer.ts"
import { parseFixture } from "../privacy/Policy.ts"
import { violationsOf } from "../privacy/Violations.ts"

const fixtures = Path.join(import.meta.dirname, "../fixtures")

const files = readdirSync(fixtures, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".json") && statSync(Path.join(fixtures, file)).isFile())
  .sort()

// A capture as X sends it. Every value in it is made up.
const captured = {
  data: {
    user: {
      __typename: "User",
      rest_id: "1234567",
      legacy: {
        screen_name: "madeup_person",
        name: "Made Up",
        description: "Hello from @madeup_person https://t.co/AbCdEf1234",
        location: "Springfield",
        created_at: "Wed Dec 09 10:11:12 +0000 2026"
      }
    },
    post: {
      __typename: "Tweet",
      rest_id: "2130000000000000000",
      legacy: {
        full_text: "@madeup_person said hi #Topic",
        user_id_str: "1234567",
        entities: {
          user_mentions: [{ screen_name: "madeup_person", id_str: "1234567", indices: [0, 14] }],
          hashtags: [{ text: "Topic", indices: [23, 29] }]
        }
      }
    }
  }
}

describe("the fixtures", () => {
  it.each(files)("%s holds no captured id, name, handle, text, link or token", (file) => {
    assert.deepStrictEqual(violationsOf(parseFixture(readFileSync(Path.join(fixtures, file), "utf8"))), [])
  })
})

describe("anonymize", () => {
  it("a capture: each value replaced, the same value by the same stand-in, X's structure and indices kept", () => {
    const [fixture] = anonymize([captured]) as [typeof captured]
    const { post, user } = fixture.data

    assert.deepStrictEqual(violationsOf(captured).length > 0, true)
    assert.deepStrictEqual(violationsOf(fixture), [])
    assert.deepStrictEqual(
      [post.legacy.user_id_str, post.legacy.entities.user_mentions[0]?.id_str],
      [user.rest_id, user.rest_id]
    )
    assert.deepStrictEqual(
      [post.legacy.full_text.slice(1, 14), post.legacy.full_text.slice(24, 29)],
      [user.legacy.screen_name, post.legacy.entities.hashtags[0]?.text]
    )
    assert.deepStrictEqual(
      [user.__typename, user.legacy.created_at],
      ["User", "Wed Dec 09 00:00:00 +0000 2026"]
    )
  })

  it("the same captures: the same fixtures", () => {
    assert.deepStrictEqual(anonymize([captured]), anonymize([captured]))
  })
})
