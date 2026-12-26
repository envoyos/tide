/**
 * The time zone this browser is on.
 * @stability unstable
 * @since 0.1.0
 */

/**
 * The browser's IANA time zone, such as "Europe/London".
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const browserZone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone
