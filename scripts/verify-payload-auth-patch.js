import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const CHECKS = [
  {
    file: 'core/session/app.js',
    id: 'app-accounts-overrideAccess',
    marker: 'collection: this.collections.accountsCollection,\n      overrideAccess: true,',
  },
  {
    file: 'core/session/app.js',
    id: 'app-users-overrideAccess',
    marker: 'collection: this.collections.usersCollection,\n      overrideAccess: true,',
  },
  {
    file: 'core/utils/cookies.js',
    id: 'cookies-exp-seconds',
    marker: 'const exp = Math.floor(tokenExpiration.getTime() / 1000);',
  },
  {
    file: 'core/session/payload.js',
    id: 'payload-crypto-import',
    marker: '__sgzRandomBytes',
  },
  {
    file: 'core/session/payload.js',
    id: 'payload-strong-oauth-password',
    marker: 'password: __sgzRandomBytes(32).toString("hex")',
  },
  {
    file: 'core/utils/session.js',
    id: 'session-safe-channel-id',
    marker: 'const channel = new BroadcastChannel(${JSON.stringify(channelID.replace("#", ""))});',
  },
]

let checkedFormats = 0
let failures = 0

for (const format of ['esm', 'cjs']) {
  const baseDir = path.resolve(__dirname, `../node_modules/payload-auth-plugin/dist/${format}`)
  if (!fs.existsSync(baseDir)) continue
  checkedFormats += 1

  for (const { file, id, marker } of CHECKS) {
    const filePath = path.join(baseDir, file)
    if (!fs.existsSync(filePath)) {
      console.error(`[verify-payload-auth-patch] Missing target file: ${format}/${file}`)
      failures += 1
      continue
    }
    const content = fs.readFileSync(filePath, 'utf8')
    if (!content.includes(marker)) {
      console.error(`[verify-payload-auth-patch] Missing patch "${id}" in ${format}/${file}`)
      failures += 1
    }
  }
}

if (checkedFormats === 0) {
  console.error('[verify-payload-auth-patch] payload-auth-plugin dist directory not found')
  process.exit(1)
}

if (failures > 0) {
  console.error(`[verify-payload-auth-patch] FAILED with ${failures} missing patch(es).`)
  process.exit(1)
}

console.log(`[verify-payload-auth-patch] OK (${checkedFormats} build format(s) verified).`)
