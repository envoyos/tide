import { assert, describe, it } from "@effect/vitest"
import { AccountId, PersonId, RequestId, typeId, UserId, XPostId } from "@envoyos/tide-domain/Ids"
import * as Schema from "effect/Schema"

describe("typeId", () => {
  it.each([
    ["account_01m9d3xr80f8dr5gymwqvafe69", true],
    ["account_01m9d7bkw0e00800000000007z", true],
    ["person_01m9d3xr80f8dr5gymwqvafe69", false],
    ["account_", false],
    ["Account_01m9d3xr80f8dr5gymwqvafe69", false],
    // The first character can carry only 3 bits: 8 and above overflow 128 bits.
    ["account_81m9d3xr80f8dr5gymwqvafe69", false],
    // Version 0 in the 11th character: not a UUID tide makes.
    ["account_01m9d3xr800f8dr5gymwqvafe6", false],
    // `u` is not in Crockford's base32.
    ["account_01m9d3xr80f8dr5gymwqvafeu9", false]
  ])("%s is an account id: %s", (input, expected) => {
    assert.strictEqual(Schema.is(typeId("account"))(input), expected)
  })
})

describe("entity ids", () => {
  it.each([
    ["AccountId", AccountId, "person_01m9d3xr80f8dr5gymwqvafe69", false],
    ["PersonId", PersonId, "person_01m9d3xr80f8dr5gymwqvafe69", true],
    ["UserId", UserId, "user_01m9d3xr80f8dr5gymwqvafe69", true],
    ["UserId", UserId, "account_01m9d3xr80f8dr5gymwqvafe69", false],
    ["RequestId", RequestId, "01a25a3e-e100-7a1b-82c3-d4e5f6a7b8c9", true],
    ["RequestId", RequestId, "not-a-uuid", false]
  ])("%s accepts %s: %s", (_name, schema, input, expected) => {
    assert.strictEqual(Schema.is(schema)(input), expected)
  })
})

describe("XPostId", () => {
  it.each([
    ["1866123456789012345", true],
    ["0", true],
    ["", false],
    ["18661234567890123456789", false],
    ["post_1866", false]
  ])("%s is a post id on X: %s", (input, expected) => {
    assert.strictEqual(Schema.is(XPostId)(input), expected)
  })
})
