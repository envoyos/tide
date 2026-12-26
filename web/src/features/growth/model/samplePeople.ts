/**
 * Several people for a list's skeleton: the sample person under distinct ids, so a list keyed by id renders them all.
 * @stability unstable
 * @since 0.0.1
 */
import { XUserId } from "@envoyos/tide-domain/Ids"
import { XUser } from "@envoyos/tide-domain/x/XUser"

import { SAMPLE_PERSON } from "../../../components/skeletonSamples.ts"

/**
 * The sample person, as the `index`th of a list.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const samplePerson = (index: number): XUser =>
  new XUser({ ...SAMPLE_PERSON, id: XUserId.make(String(1_000 + index)) })
