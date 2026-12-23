import { assert, it } from "@effect/vitest"
import { TideApi } from "@envoyos/tide-domain/Api"
import { Authentication } from "@envoyos/tide-domain/Auth"
import * as Errors from "@envoyos/tide-domain/Errors"
import * as HttpApi from "effect/http-api/HttpApi"
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import type * as HttpApiMiddleware from "effect/http-api/HttpApiMiddleware"
import * as Schema from "effect/Schema"
import type * as SchemaAST from "effect/SchemaAST"

type Part = "params" | "query" | "headers" | "payload" | "success" | "error"

const open = (ast: SchemaAST.AST) =>
  ast._tag === "Unknown" || ast._tag === "Any" ||
  (ast._tag === "Declaration" &&
    ["effect/schema/Json", "effect/schema/MutableJson"].includes(
      String((ast.annotations?.representation as { id?: unknown } | undefined)?.id)
    ))

// Walks the type and encoded sides. Shared nodes such as `Schema.Json` recur, so only a recursive `Suspend` stops
// the walk.
const openSites = (root: SchemaAST.AST) => {
  const found: Array<string> = []
  const entered = new Set<SchemaAST.AST>()

  const walk = (ast: SchemaAST.AST, path: string): void => {
    if (open(ast)) found.push(path)

    for (const link of ast.encoding ?? []) walk(link.to, path)

    switch (ast._tag) {
      case "Declaration":
        return ast.typeParameters.forEach((parameter) => walk(parameter, path))
      case "Arrays":
        return [...ast.elements, ...ast.rest].forEach((element) => walk(element, path + "[]"))
      case "Objects":
        ast.propertySignatures.forEach((property) => walk(property.type, path + "." + String(property.name)))
        return ast.indexSignatures.forEach((index) => walk(index.type, path + ".*"))
      case "Union":
        return ast.types.forEach((member) => walk(member, path))
      case "Suspend": {
        if (entered.has(ast)) return
        entered.add(ast)
        walk(ast.thunk(), path)
        entered.delete(ast)
      }
    }
  }

  walk(root, "")
  return found
}

const parts = (endpoint: HttpApiEndpoint.Top): ReadonlyArray<readonly [Part, Schema.Top]> => [
  ...(endpoint.params ? [["params", endpoint.params] as const] : []),
  ...(endpoint.query ? [["query", endpoint.query] as const] : []),
  ...(endpoint.headers ? [["headers", endpoint.headers] as const] : []),
  ...[...endpoint.payload.values()].flatMap(({ schemas }) => schemas.map((schema) => ["payload", schema] as const)),
  ...[...endpoint.success].map((schema) => ["success", schema] as const),
  ...[...endpoint.error].map((schema) => ["error", schema] as const)
]

// The open values, by why, keyed by group, endpoint, part and path. Entries marked "fix" are today's debt: remove
// each with the change that types it.
const allowedOpen = new Set(
  Object.values({
    "AG-UI's RunAgentInput, owned by effect/ai: client state, props and metadata the protocol leaves open": [
      "ask.run payload.forwardedProps",
      "ask.run payload.messages[]",
      "ask.run payload.messages[].content.*",
      "ask.run payload.messages[].content[]",
      "ask.run payload.messages[].content[].metadata",
      "ask.run payload.messages[].metadata.*",
      "ask.run payload.messages[].toolCalls[]",
      "ask.run payload.messages[].toolCalls[].metadata.*",
      "ask.run payload.resume[]",
      "ask.run payload.resume[].metadata.*",
      "ask.run payload.resume[].payload",
      "ask.run payload.state",
      "ask.run payload.tools[].metadata.*",
      "ask.run payload.tools[].parameters"
    ],
    "fix: tool arguments and results, typed by each Ask tool's own schema": [
      "ask.thread success.messages[].parts[].params",
      "ask.thread success.messages[].parts[].result"
    ],
    "fix: the MCP client config is a fixed shape (T04-10)": ["mcp.config success.config.*"],
    "fix: each preference key has a known value type": ["me.preferences success.*", "me.setPreference payload.value"]
  }).flat()
)

// Tide has no public-marker middleware: a group without `Authentication` is public, so each one is named here.
const publicEndpoints = new Set(
  Object.values({
    "Clients read the release and contract version before they can sign in": ["system.version"],
    "A device redeems its one-time code before it holds a token": ["pairing.pair"]
  }).flat()
)

// Errors declared outside @envoyos/tide-domain/Errors, by why.
const allowedForeignErrors = new Set(
  Object.values({
    "fix: AG-UI input failures use effect's HttpApiError.BadRequest, not InvalidRequest": ["ask.run"]
  }).flat()
)

const errorClasses: ReadonlyArray<Schema.Top> = Object.values<unknown>(Errors).filter(Schema.isSchema)

// Endpoints keep each error in its response form, memoized per class, so a probe endpoint yields the same values.
const errorResponses = new Set<unknown>(HttpApiEndpoint.get("probe", "/probe", { error: errorClasses }).error)

it("declares every endpoint typed, authenticated or listed as public, and with domain errors", () => {
  const problems: Array<string> = []
  const found = { open: new Set<string>(), public: new Set<string>(), foreign: new Set<string>() }

  HttpApi.reflect(TideApi, {
    onGroup: () => {},
    onEndpoint: ({ endpoint, group }) => {
      const name = group.identifier + "." + endpoint.identifier

      for (const [part, schema] of parts(endpoint)) {
        for (const path of openSites(schema.ast)) {
          const key = name + " " + part + path
          found.open.add(key)
          if (!allowedOpen.has(key)) problems.push("open value at " + key)
        }
      }

      const middlewares = [...endpoint.middlewares]
      if (!middlewares.includes(Authentication)) {
        found.public.add(name)
        if (!publicEndpoints.has(name)) problems.push(name + " has no Authentication middleware")
      }

      const foreign = [...endpoint.error].filter((schema) => !errorResponses.has(schema)).concat(
        middlewares.flatMap((middleware) => [...(middleware as HttpApiMiddleware.AnyService).error]).filter(
          (schema) => !errorClasses.includes(schema)
        )
      )
      if (foreign.length > 0) {
        found.foreign.add(name)
        if (!allowedForeignErrors.has(name)) problems.push(name + " declares an error outside the domain's Errors")
      }
    }
  })

  assert.deepStrictEqual([...new Set(problems)], [])
  // An entry for a removed or tightened endpoint would keep its permission to reopen, and a detector that stops
  // matching would find nothing and pass.
  assert.deepStrictEqual([...allowedOpen].filter((key) => !found.open.has(key)), [])
  assert.deepStrictEqual([...publicEndpoints].filter((name) => !found.public.has(name)), [])
  assert.deepStrictEqual([...allowedForeignErrors].filter((name) => !found.foreign.has(name)), [])
})
