// Run with Node from the project root. BROWSER_BIN can point to an installed Chromium-based browser.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

const browser = [
  process.env.BROWSER_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome',
].find(bin => bin && existsSync(bin))
if (!browser) throw new Error('Set BROWSER_BIN to an installed Chromium browser.')

const parent = realpathSync(tmpdir())
const temp = mkdtempSync(path.join(parent, 'writing-workshop-test-'))
try {
  const bundle = await build({
    configFile: false, publicDir: false, logLevel: 'error', plugins: [react()],
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: { write: false, lib: { entry: 'scripts/writing-browser-cases.jsx', name: 'WritingTest', formats: ['iife'] },
      rolldownOptions: { output: { codeSplitting: false } } },
  })
  const output = (Array.isArray(bundle) ? bundle[0] : bundle).output
  const js = output.find(asset => asset.type === 'chunk').code
  const css = output.find(asset => asset.fileName.endsWith('.css'))?.source ?? ''
  const file = path.join(temp, 'test.html')
  writeFileSync(file, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}#root{max-width:360px}</style><body data-fixture="workshop"><div id="root"></div><pre id="checks"></pre><script>${js.replace(/<\/script/gi, '<\\/script')}</script>`)
  const result = spawnSync(browser, ['--headless', '--disable-gpu', '--no-first-run', '--disable-background-networking',
    '--window-size=360,800', '--user-data-dir=' + path.join(temp, 'profile'), '--virtual-time-budget=1000000',
    '--dump-dom', pathToFileURL(file).href], { windowsHide: true, timeout: 90000, maxBuffer: 12 * 1024 * 1024, encoding: 'utf8' })
  if (result.error) throw result.error
  const dom = result.stdout || ''
  const checks = dom.match(/<pre id="checks">([\s\S]*?)<\/pre>/)?.[1]
  console.log(checks || 'No browser checks completed.')
  if (!dom.includes('<body data-fixture="workshop" data-result="passed">')) {
    throw new Error('Browser suite did not finish successfully. ' + (dom.match(/<div id="root">([\s\S]*?)<pre id="checks">/)?.[1] || result.stderr).slice(-1200))
  }
} finally {
  if (path.dirname(realpathSync(temp)) === parent && path.basename(temp).startsWith('writing-workshop-test-')) {
    rmSync(temp, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
  }
}
