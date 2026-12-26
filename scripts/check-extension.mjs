// Check the unpacked Chromium origin before signing or accepting a release.
import assert from "node:assert/strict"
import { createHash, createPublicKey } from "node:crypto"
import { readFileSync } from "node:fs"

const manifest = JSON.parse(readFileSync(0, "utf8"))
const version = process.argv[2]
assert.equal(manifest.manifest_version, 3)
assert.equal(manifest.version_name, version)
// The fourth number names the build. Releases up to beta.2 have none.
assert.equal(manifest.version.split(".").slice(0, 3).join("."), version.split("-")[0])

// The first two prereleases had path-dependent IDs.
if (manifest.key !== undefined || !["0.1.0-beta.0", "0.1.0-beta.1"].includes(version)) {
  const key = Buffer.from(manifest.key, "base64")
  createPublicKey({ key, format: "der", type: "spki" })
  const id = createHash("sha256").update(key).digest("hex").slice(0, 32)
    .replace(/[0-9a-f]/g, (digit) => "abcdefghijklmnop"[parseInt(digit, 16)])
  assert.equal(
    id,
    "jcbcablfcefaegbmofdcnejcilajdpif",
    "Changing the extension ID requires migrating existing installations"
  )
}
