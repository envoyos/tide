// The extension's manifest (MV3), written to `dist/manifest.json` by the build with the version from package.json.

// mobile.x.com: X's mobile web on a phone (Orion on iPhone), which mostly redirects to x.com.
const X = ["https://x.com/*", "https://twitter.com/*", "https://mobile.x.com/*"]

/**
 * The manifest of `version`. `build` and the `background` file's name both come from that script's content: Chromium
 * keeps running the background script it cached for this extension's id until its version and its file name have both
 * changed, so a build that kept either could get an older build's background behind its own popup.
 */
export const manifest = ({ version, build, background }: {
  readonly version: string
  readonly build: number
  readonly background: string
}) => ({
  manifest_version: 3,
  // Public identity for unpacked Chromium installs. Changing it invalidates the configured extension origin.
  key:
    "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAs5q209rGGiUpPkFH/D+oavUmhlHDEdBix5N8Q7GvetcMjbMZyM3QlrMR4CKYlTgvcEMNQWZkDhTuKqHAffLLwS9Nefc54iRGGT+qMFxLL+CLQ8o/NQDxwsdWBcgMYZFqx1VNG2s6TTWh/VR3Atnog6psGjoXFqhYuQ4BDwO9Y7ySDWhz5YBl8+RxA/0aeTyXZZm/tzvRXthd/ABx5VdBbrGDso+W5AgK2Ed0R2TFtV48yP33r4Ove2Nnf6FnXVicJNyYKKwZ4ysPAoflfxekst/jzeQ+XN9pXohuGfyZW4etO832iNjCEl9ogMwAY1Vz7V9bhlRSaCQpoYmn/h0MIQIDAQAB",
  name: "tide",
  // Chromium accepts only numeric components in version, each up to 65535.
  version: `${version.split("-")[0]}.${build}`,
  version_name: version,
  description:
    "Keeps what you see and do on X for tide. It reads what X already loaded, and never posts, likes or follows.",
  // `cookies` reads X's `twid` cookie only: the id of the account signed in. `alarms` wakes the uploader. `scripting`
  // joins pages of X that were open before the extension was installed or reloaded.
  permissions: ["storage", "unlimitedStorage", "cookies", "alarms", "scripting"],
  host_permissions: X,
  // tide's own address is asked for when it is set in the popup or options, using a single HTTPS origin.
  optional_host_permissions: ["https://*/*"],
  // A classic script, not a module: built as one file, so browsers without module service workers (Orion) run it.
  background: { service_worker: background },
  content_scripts: [
    { matches: X, js: ["hook.js"], run_at: "document_start", world: "MAIN" },
    { matches: X, js: ["relay.js"], run_at: "document_start" },
    { matches: X, js: ["overlay.js"], run_at: "document_idle" }
  ],
  action: {
    default_popup: "popup.html",
    default_title: "tide",
    default_icon: { 16: "icon-16.png", 32: "icon-32.png" }
  },
  // Tide opens this page with its address and a one-time code. It is the only one a website can open, so Tide can tell
  // whether the extension is installed. No site can frame it, and it does nothing before the person presses Connect.
  web_accessible_resources: [{ resources: ["connect.html"], matches: ["https://*/*"] }],
  content_security_policy: { extension_pages: "script-src 'self'; object-src 'self'; frame-ancestors 'none'" },
  options_ui: { page: "options.html", open_in_tab: true },
  icons: { 16: "icon-16.png", 32: "icon-32.png", 48: "icon-48.png", 128: "icon-128.png" }
})
