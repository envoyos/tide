/**
 * Report only observed service availability. A probe must never spend tokens or write user files.
 * @stability unstable
 * @since 0.0.1
 */
type State = "unknown" | "available" | "disabled" | "unavailable"

/** @internal */
export const capabilities: { ai: State; storage: State } = { ai: "unknown", storage: "unknown" }
