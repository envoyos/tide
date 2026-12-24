/**
 * Every action that changes the world, for the store to play saved ones again after a reload.
 * @stability unstable
 * @since 0.0.1
 */
import type { ActionDef } from "./store.ts"
import {
  deleteConversation,
  finishAsk,
  keepScreenshot,
  proposeFromAsk,
  sendAsk,
  startConversation
} from "./world/askActions.ts"
import {
  abandonExperiment,
  finishExperiment,
  markDone,
  openWindow,
  raiseHealthFlag,
  setTags,
  someoneWaits
} from "./world/growthActions.ts"
import { keepAngle } from "./world/keepAngle.ts"
import {
  acceptMemory,
  createMemory,
  editMemory,
  rejectMemory,
  restoreMemory,
  retireMemory
} from "./world/memoryActions.ts"
import { createSuggestion, moveSuggestion, setSuggestionImage } from "./world/moves.ts"
import { approveReview, commentOnReview, withdrawReview } from "./world/reviews.ts"
import { makeUnsure, missCycles, startCycle } from "./world/session.ts"
import {
  archiveAccount,
  createAccount,
  createDevice,
  deleteAccount,
  renameDevice,
  renameProfile,
  revokeDevice,
  setPhoto,
  setPreference,
  updateAccount,
  updateSettings
} from "./world/setup.ts"
import { addEmptyAccount, arriveSuggestion, clearInbox, publishNext, setCapture } from "./world/toggles.ts"

/**
 * The definitions of every preview action, by which the store plays saved actions again after a reload. A saved action
 * missing here no longer plays, and the panel offers a reset.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const ACTIONS: ReadonlyArray<ActionDef> = [
  renameProfile,
  setPhoto,
  setPreference,
  moveSuggestion,
  createSuggestion,
  setSuggestionImage,
  updateSettings,
  createAccount,
  updateAccount,
  archiveAccount,
  deleteAccount,
  arriveSuggestion,
  setCapture,
  clearInbox,
  publishNext,
  addEmptyAccount,
  startCycle,
  makeUnsure,
  missCycles,
  keepAngle,
  openWindow,
  someoneWaits,
  markDone,
  setTags,
  abandonExperiment,
  finishExperiment,
  raiseHealthFlag,
  createMemory,
  editMemory,
  acceptMemory,
  rejectMemory,
  retireMemory,
  restoreMemory,
  createDevice,
  renameDevice,
  revokeDevice,
  startConversation,
  deleteConversation,
  sendAsk,
  proposeFromAsk,
  finishAsk,
  keepScreenshot,
  approveReview,
  commentOnReview,
  withdrawReview
].map((action) => action.def)
