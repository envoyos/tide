/**
 * The world's counter for made-up ids.
 * @stability unstable
 * @since 0.0.1
 */
import type { World } from "./World.ts"

/**
 * Takes the next number for a made-up id, counting up the world's counter: ids made after the world opened stay apart
 * from its own.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const nextNumber = (world: World): number => ++world.counter
