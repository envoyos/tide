/**
 * Settings, Storage: image storage against the user's limit.
 * @stability unstable
 * @since 0.0.1
 */
import { StorageUsage } from "@envoyos/tide-domain/media/StoredMedia"
import { numbers } from "@envoyos/tide-ui/format"
import { ImageIcon, ImagesIcon } from "@envoyos/tide-ui/icons"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { UsageBar, type UsagePart } from "@envoyos/tide-ui/tide/settings/usage-bar"
import { useMemo } from "react"

import { appName } from "../../../lib/session/identity.ts"
import { storageAtom } from "../atoms/settings.ts"
import { Loaded } from "../components/Loaded.tsx"

const DRAFTS = <ImageIcon />
const POSTS = <ImagesIcon />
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
      title="Image storage"
      description={`Private images stored by ${appName}.`}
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
    { key: "drafts", label: "Draft images", value: usage.drafts.bytes, colour: "var(--color-chart-1)" },
    { key: "posts", label: "Your posts' images", value: usage.posts.bytes, colour: "var(--color-chart-2)" },
    ...(other > 0 ? [{ key: "other", label: "Other and reserved", value: other, colour: "var(--color-fg-faint)" }] : [])
  ], [usage, other])

  return (
    <>
      <div className="py-4 shadow-[inset_0_-1px_0_var(--color-hairline)]">
        {usage.limitBytes > 0 && <UsageBar parts={parts} limit={usage.limitBytes} />}
        <p className="mt-2 text-sm text-fg-muted">
          {numbers.bytes(Math.max(0, usage.limitBytes - usage.usedBytes))} available.
          {other > 0 && " Other usage can include screenshots, previous versions and pending uploads."}
        </p>
      </div>
      <SettingsRow
        icon={DRAFTS}
        title="Draft images"
        description={`${images(usage.drafts.count)}, ${numbers.bytes(usage.drafts.bytes)}`}
      />
      <SettingsRow
        icon={POSTS}
        title="Your posts' images"
        description={`${images(usage.posts.count)}, ${numbers.bytes(usage.posts.bytes)}`}
      />
      {usage.usedBytes < usage.limitBytes ?
        null :
        (
          <output className="mb-3.5 block rounded-[10px] bg-danger-tint px-3 py-2.5 text-[13px] leading-[18px] text-danger-fg">
            Storage is full. Remove unused draft images or increase the application quota in Console, then retry your
            upload.
          </output>
        )}
    </>
  )
}
