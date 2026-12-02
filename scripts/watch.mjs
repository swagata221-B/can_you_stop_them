import {context} from 'esbuild'

const shared = {
  bundle: true,
  logLevel: 'warning',
  sourcemap: 'linked',
  target: 'es2023',
}

const client = await context({
  ...shared,
  entryPoints: ['src/client/bridge.ts'],
  format: 'esm',
  outdir: 'public',
  platform: 'browser',
})
const server = await context({
  ...shared,
  entryPoints: ['src/server/index.ts'],
  format: 'cjs',
  outdir: 'dist/server',
  platform: 'node',
})

const stop = () => void Promise.all([client.dispose(), server.dispose()])
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
await Promise.all([client.watch(), server.watch()])
