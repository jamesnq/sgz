import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

function patchFile(filePath, replacements, label) {
  if (!fs.existsSync(filePath)) return false

  let content = fs.readFileSync(filePath, 'utf8')
  let changed = false

  for (const { id, alreadyPatched, search, replace } of replacements) {
    if (alreadyPatched && content.includes(alreadyPatched)) {
      continue
    }
    if (!content.includes(search)) {
      console.warn(`[scripts/patch-payload-auth.js] Patch "${id}" did not match in ${label}`)
      continue
    }
    content = content.replace(search, replace)
    changed = true
  }

  if (changed) {
    fs.writeFileSync(filePath, content, 'utf8')
    console.log(`[scripts/patch-payload-auth.js] Patched ${label}`)
  }
  return true
}

for (const format of ['esm', 'cjs']) {
  const baseDir = path.resolve(__dirname, `../node_modules/payload-auth-plugin/dist/${format}`)
  if (!fs.existsSync(baseDir)) continue

  // 1. app.js: add overrideAccess: true for account & user lookups
  patchFile(
    path.join(baseDir, 'core/session/app.js'),
    [
      {
        id: 'app-accounts-overrideAccess',
        alreadyPatched:
          'collection: this.collections.accountsCollection,\n      overrideAccess: true,',
        search: 'collection: this.collections.accountsCollection,\n      where: {',
        replace:
          'collection: this.collections.accountsCollection,\n      overrideAccess: true,\n      where: {',
      },
      {
        id: 'app-users-overrideAccess',
        alreadyPatched:
          'collection: this.collections.usersCollection,\n      overrideAccess: true,',
        search: 'collection: this.collections.usersCollection,\n      where: {',
        replace:
          'collection: this.collections.usersCollection,\n      overrideAccess: true,\n      where: {',
      },
    ],
    `${format}/core/session/app.js`,
  )

  // 2. cookies.js: fix JWT exp calculation (was adding ms timestamp to seconds -> year 58,000!)
  patchFile(
    path.join(baseDir, 'core/utils/cookies.js'),
    [
      {
        id: 'cookies-exp-seconds',
        alreadyPatched: 'const exp = Math.floor(tokenExpiration.getTime() / 1000);',
        search: 'const exp = issuedAt + tokenExpiration.getTime();',
        replace: 'const exp = Math.floor(tokenExpiration.getTime() / 1000);',
      },
    ],
    `${format}/core/utils/cookies.js`,
  )

  // 3. payload.js: replace weak 32-bit hashCode OAuth password with 256-bit CSPRNG hex password
  const randomPasswordImport =
    format === 'esm'
      ? 'import { randomBytes as __sgzRandomBytes } from "node:crypto";\n'
      : 'const { randomBytes: __sgzRandomBytes } = require("node:crypto");\n'

  patchFile(
    path.join(baseDir, 'core/session/payload.js'),
    [
      {
        id: 'payload-crypto-import',
        alreadyPatched: '__sgzRandomBytes',
        search: '// src/core/session/payload.ts\n',
        replace: `// src/core/session/payload.ts\n${randomPasswordImport}`,
      },
      {
        id: 'payload-strong-oauth-password',
        alreadyPatched: 'password: __sgzRandomBytes(32).toString("hex")',
        search: 'password: hashCode(accountInfo.email + payload.secret).toString()',
        replace: 'password: __sgzRandomBytes(32).toString("hex")',
      },
    ],
    `${format}/core/session/payload.js`,
  )

  // 4. session.js: safely serialize channelID to prevent reflected script injection
  patchFile(
    path.join(baseDir, 'core/utils/session.js'),
    [
      {
        id: 'session-safe-channel-id',
        alreadyPatched: 'const channel = new BroadcastChannel(${JSON.stringify(channelID.replace("#", ""))});',
        search: "const channel = new BroadcastChannel('${channelID.replace(\"#\", \"\")}');",
        replace:
          'const channel = new BroadcastChannel(${JSON.stringify(channelID.replace("#", ""))});',
      },
    ],
    `${format}/core/utils/session.js`,
  )
}
