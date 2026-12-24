import { assert, describe, it } from "@effect/vitest"
import { TideApi } from "@envoyos/tide-domain/Api"
import * as HttpApi from "effect/http-api/HttpApi"
import * as OpenApi from "effect/http-api/OpenApi"

describe("TideApi", () => {
  it("serves every group under /tide", () => {
    const spec = OpenApi.fromApi(TideApi)

    const outside = Object.keys(spec.paths).filter((path) => !path.startsWith("/tide/"))

    assert.deepStrictEqual(outside, [])
  })

  it("gives every endpoint a unique name and route", () => {
    const names: Array<string> = []
    const routes: Array<string> = []
    HttpApi.reflect(TideApi, {
      onGroup: () => {},
      onEndpoint: ({ endpoint, group }) => {
        names.push(`${group.identifier}.${endpoint.identifier}`)
        routes.push(`${endpoint.method} ${endpoint.path}`)
      }
    })

    assert.strictEqual(new Set(names).size, names.length)
    assert.strictEqual(new Set(routes).size, routes.length)
  })

  it("lets no fixed path take a handle's place", () => {
    const routes: Array<{ readonly name: string; readonly method: string; readonly segments: Array<string> }> = []
    HttpApi.reflect(TideApi, {
      onGroup: () => {},
      onEndpoint: ({ endpoint, group }) => {
        routes.push({
          name: `${group.identifier}.${endpoint.identifier}`,
          method: endpoint.method,
          segments: endpoint.path.split("/")
        })
      }
    })
    const shadowed = routes.flatMap((route) =>
      routes.filter((other) =>
        other !== route && other.method === route.method && other.segments.length === route.segments.length &&
        route.segments.some((segment, i) => segment === ":handle" && /^[A-Za-z0-9_]{1,15}$/.test(other.segments[i]!)) &&
        route.segments.every((segment, i) => segment.startsWith(":") || segment === other.segments[i])
      ).map((other) => `${other.name} shadows ${route.name}`)
    )

    assert.deepStrictEqual(shadowed, [])
  })
})
