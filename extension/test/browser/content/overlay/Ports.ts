// The background's side of the ports questions go over: what each was asked, what it answers, and whether it was closed.
import type { Reply, Turn } from "../../../../src/protocol/Overlay.ts"

export interface OpenedPort {
  readonly turn: Turn | undefined
  /** The page disconnected it. */
  readonly closed: boolean
  readonly deliver: (...replies: ReadonlyArray<Reply>) => void
  /** The background goes away. */
  readonly drop: () => void
}

/** `chrome.runtime.connect`, and every port it opened, in order. */
export const stubPorts = () => {
  const ports: Array<OpenedPort> = []
  const connect = () => {
    let turn: Turn | undefined
    let closed = false
    let receive: (reply: Reply) => void = () => undefined
    let dropped = () => {}
    ports.push({
      get turn() {
        return turn
      },
      get closed() {
        return closed
      },
      deliver: (...replies) => replies.forEach((reply) => receive(reply)),
      drop: () => dropped()
    })
    return {
      onMessage: { addListener: (listener: typeof receive) => void (receive = listener) },
      onDisconnect: { addListener: (listener: typeof dropped) => void (dropped = listener) },
      postMessage: (sent: Turn) => void (turn = sent),
      disconnect: () => void (closed = true)
    }
  }
  return { connect, ports }
}
