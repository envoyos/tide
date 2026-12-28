/**
 * Settings, Storage: image storage against the user's limit.
 * @stability unstable
 * @since 0.0.1
 */
import { StorageUsage } from "@envoyos/tide-domain/media/StoredMedia"
import { numbers } from "@envoyos/tide-ui/format"
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { UsageBar, type UsagePart } from "@envoyos/tide-ui/tide/settings/usage-bar"
import { useMemo } from "react"

import { storageAtom } from "../atoms/settings.ts"
import { Loaded } from "../components/Loaded.tsx"

const MB = 1024 * 1024

const SAMPLE = new StorageUsage({
  usedBytes: 120 * MB,
  limitBytes: 1024 * MB,
  drafts: { count: 10, bytes: 20 * MB },
  posts: { count: 40, bytes: 100 * MB }
})

const images = (count: number) => `${count} ${count === 1 ? "image" : "images"}`

/**
 * What tide keeps for the user in its storage, against their limit: draft images and copies of their own posts'.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function StorageScreen() {
  return (
    <SettingsSection
      title="Images"
      description="Only you can see them."
    >
      <Loaded atom={storageAtom} sample={SAMPLE} what="your storage">{renderUsage}</Loaded>
    </SettingsSection>
  )
}

function renderUsage(usage: StorageUsage) {
  return <Usage usage={usage} />
}

function Usage({ usage }: { readonly usage: StorageUsage }) {
  const other = usage.usedBytes - usage.drafts.bytes - usage.posts.bytes
  const parts = useMemo<ReadonlyArray<UsagePart>>(() => [
    {
      key: "drafts",
      label: `${images(usage.drafts.count)} in drafts`,
      value: usage.drafts.bytes,
      colour: "var(--color-chart-1)"
    },
    {
      key: "posts",
      label: `${images(usage.posts.count)} from your posts`,
      value: usage.posts.bytes,
      colour: "var(--color-chart-2)"
    },
    ...(other > 0 ? [{ key: "other", label: "Other and reserved", value: other, colour: "var(--color-fg-faint)" }] : [])
  ], [usage, other])

  return (
    <>
      <div className="py-3">
        {usage.limitBytes > 0 && <UsageBar parts={parts} limit={usage.limitBytes} />}
        <p className="mt-2 text-sm text-fg-muted">
          {numbers.bytes(Math.max(0, usage.limitBytes - usage.usedBytes))} available.
          {other > 0 && " Other covers screenshots, older versions and uploads under way."}
        </p>
      </div>
      {usage.usedBytes < usage.limitBytes ?
        null :
        (
          <output className="mb-3.5 block rounded-[10px] bg-danger-tint px-3 py-2.5 text-[13px] leading-[18px] text-danger-fg">
            Storage is full. Delete draft images you no longer need, or raise the limit in Console.
          </output>
        )}
    </>
  )
}
