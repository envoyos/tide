import { CopyField } from "@envoyos/tide-ui/tide/settings/copy-field"

const TOKEN = "tide_dev_9f3k2m7q1x8v4b6n0z5c"
const CONFIG = JSON.stringify({ mcpServers: { workspace: { type: "http", url: "https://tide.example/mcp" } } }, null, 2)

export default function CopyFields() {
  return (
    <div className="flex w-full max-w-[520px] flex-col gap-3">
      <CopyField value={TOKEN} label="the token" />
      <CopyField value={CONFIG} label="the config" block />
    </div>
  )
}
