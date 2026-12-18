import {cp, mkdir, readdir, readFile, rm, writeFile} from 'node:fs/promises'
import {basename, extname} from 'node:path'
import {fileURLToPath} from 'node:url'

const publicDir = new URL('../public/', import.meta.url)
const webDir = new URL('../dist/web/', import.meta.url)

await rm(webDir, {recursive: true, force: true})
await mkdir(webDir, {recursive: true})
// The standalone build ships only audio with a known license (see CREDITS.txt).
// Reddit-only audio (AI radio voice, applause, unverified tracks) stays out.
const ALLOWED_AUDIO = new Set([
  'five-armies.mp3',
  'clash-defiant.mp3',
  'volatile-reaction.mp3',
])
const AUDIO = new Set([
  '.mp3',
  '.ogg',
  '.wav',
  '.m4a',
  '.aac',
  '.flac',
  '.opus',
])
const isAudio = file => AUDIO.has(extname(file).toLowerCase())

await cp(publicDir, webDir, {
  recursive: true,
  filter: source => {
    const name = basename(source)
    if (/^bridge\.js(?:\.map)?$/.test(name)) return false
    return !isAudio(name) || ALLOWED_AUDIO.has(name)
  },
})

for (const name of [
  'index.html',
  'drill.html',
  'daily.html',
  'campaign.html',
]) {
  const page = new URL(name, webDir)
  const source = await readFile(page, 'utf8')
  const standalone = source
    .replace('data-platform="reddit"', 'data-platform="web"')
    .replace('<script type="module" src="./bridge.js"></script>\n', '')
  await writeFile(page, standalone)
}

await cp(new URL('../LICENSE', import.meta.url), new URL('LICENSE', webDir))
await writeFile(
  new URL('CREDITS.txt', webDir),
  `Can You Stop Them? - standalone browser build

Game design, code and art: the "Can You Stop Them?" team (MIST students).
AI tools were used for code assistance. The campus backgrounds are AI-assisted
illustrations, art-directed and edited by the team.

Music (shortened, faded and re-encoded for the game):
- "Five Armies" by Kevin MacLeod (incompetech.com)
  https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100875
- "Clash Defiant" by Kevin MacLeod (incompetech.com)
  https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600003
- "Volatile Reaction" by Kevin MacLeod (incompetech.com)
  https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1400039
Licensed under Creative Commons: By Attribution 4.0
https://creativecommons.org/licenses/by/4.0/

Sound effects are synthesized in the browser by the game code.

Title font: Russo One by Jovanny Lemonad, SIL Open Font License 1.1
(see assets/RussoOne-OFL.txt).
`,
)

const shipped = await readdir(webDir, {recursive: true})
const stray = shipped.filter(
  file => isAudio(file) && !ALLOWED_AUDIO.has(basename(file)),
)
const missing = [...ALLOWED_AUDIO].filter(
  name => !shipped.some(file => basename(file) === name),
)
if (stray.length || missing.length) {
  throw new Error(
    `Standalone audio check failed. Unexpected: ${stray.join(', ') || 'none'}. Missing: ${missing.join(', ') || 'none'}.`,
  )
}
console.log(`Static browser build: ${fileURLToPath(webDir)}`)
