/**
 * The version of the HTTP contract. Bump it when a change breaks clients built against the previous one; clients send
 * it in the `x-contract-version` header and are told to reload (the web app) or update (the extension) on a mismatch.
 * It imports nothing, so the web app's entry can send it before the contract's schemas download.
 *
 * @since 0.0.1
 */

/**
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const ContractVersion = 6

/**
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const contractVersionHeader = "x-contract-version"
