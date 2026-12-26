/**
 * A seeded source of made-up numbers: the same seed gives the same world on every load, so a review sees the same log,
 * and an action saved before a reload finds what it changed.
 * @stability unstable
 * @since 0.0.1
 */

/**
 * Makes a source of numbers in [0, 1) from `seed`, the same sequence every time (mulberry32).
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const seeded = (seed: number): () => number => {
  let state = seed >>> 0

  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
}

/**
 * Draws a whole number from `from` up to and including `to` from `random`.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const between = (random: () => number, from: number, to: number): number =>
  from + Math.floor(random() * (to - from + 1))
