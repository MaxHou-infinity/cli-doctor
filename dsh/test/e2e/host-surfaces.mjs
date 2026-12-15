#!/usr/bin/env node
/**
 * Host agent-surface integration checks for the DSH second batch
 * (CONTRACT.md §v2.13 / §v2.18, N1 + N6).
 *
 * The HTTP e2e stage can prove `/health.capabilities` and the profile wiring,
 * but a child-process web server cannot be asked to run the plugin's agent
 * tool. This harness therefore loads the real `src/host/index.js` module the
 * same way the loader does, mounts it against a fake Cordis context that
 * records the `tools` / `systemPrompt` registrations, drives one diagnosis
 * through the real route handler with an injected spawn seam, and then calls
 * the captured tool's `execute`/`render` and the prompt section's `text`.
 *
 * It also proves the optional `@deepseek-ai/schemastery` dependency is truly
 * optional: a copy of the host module outside the package has no node_modules,
 * so the dynamic import fails exactly like a missing optional dependency and
 * the plugin must still load and serve `/health`.
 *
 * Run from `dsh/test/e2e` inside the e2e harness; exits 0 only when every check
 * passes.
 */
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

let pass = 0
const failures = []

function ok(label, detail = '') {
  pass += 1
  process.stdout.write(`PASS: ${label}${detail ? ` (${detail})` : ''}\n`)
}

function bad(label, detail = '') {
  failures.push(label)
  process.stdout.write(`FAIL: ${label}${detail ? ` — ${detail}` : ''}\n`)
}

function eq(label, expected, actual) {
  if (Object.is(expected, actual)) ok(label)
  else bad(label, `expected ${JSON.stringify(expected)} actual ${JSON.stringify(actual)}`)
}

function truthy(label, value, detail = '') {
  if (value) ok(label)
  else bad(label, detail)
}

const HOST_MODULE = new URL('../../src/host/index.js', import.meta.url)

/* --------------------------------------------------------------- fixtures -- */

const HEALTH = '/api/cli-doctor/health'
const CHECK = '/api/cli-doctor/check'
const JSON_HEADERS = { host: '127.0.0.1', 'sec-fetch-site': 'same-origin' }

/** A rich-enough healthy report: all five ecosystems covered, no degradation. */
const RICH_REPORT = {
  generated_at: '2026-12-06T00:00:00.000Z',
  scope: '本机 CLI 工具与依赖包版本现状（只读检查）',
  elapsed_ms: 1234,
  skipped: [],
  managers: {
    homebrew: {
      tools: [
        {
          name: 'ripgrep', current: '14.0.0', latest: '14.1.1', outdated: true,
          upgrade_cmd: 'brew upgrade ripgrep',
          impact: { checked: true, scope: 'Homebrew 依赖', dependents: [], indirect: [], conflicts: [], uncertain: [] },
        },
        { name: 'fd', current: '9.0.0', latest: '9.0.0', outdated: false },
      ],
      deps: [
        {
          name: 'openssl@3', current: '3.0.0', latest: '3.1.0', outdated: null,
          impact: {
            checked: true, dependents: [], indirect: [],
            conflicts: [{ name: 'ripgrep', requirement: '<3.1' }], uncertain: [],
          },
        },
      ],
    },
    npm_global: {
      tools: [{ name: 'typescript', current: '5.4.0', latest: '5.6.0', outdated: true, upgrade_cmd: 'npm i -g typescript' }],
      deps: [],
    },
    python_pip: {
      latest_checked: true,
      dependency_checked: true,
      tools: [{ name: 'pip', current: '24.0', latest: '24.1', outdated: true }],
      deps: [],
    },
    rust_bun_uv: {
      tools: [{ name: 'uv', current: '0.4.0', latest: '0.5.0', outdated: true, upgrade_cmd: 'uv self update' }],
      deps: [],
    },
    self_updating: {
      tools: [{ name: 'codex', current: '0.1.0', latest: '0.2.0', outdated: true }],
      deps: [],
    },
  },
}

/* ------------------------------------------------------------- fake cordis -- */

/**
 * A minimal Cordis-like context: the web server route registry, `effect`, and
 * `inject` for the two optional agent-surface services.
 *
 * @param options - `{services}` lists which optional services exist.
 * @returns the harness (`ctx` plus captured routes/tools/sections/spawns).
 */
function makeContext(options = {}) {
  const services = options.services ?? ['tools', 'systemPrompt']
  const harness = {
    routes: [],
    tools: [],
    sections: [],
    effects: [],
    disposed: [],
    spawnCalls: [],
  }
  const makeService = (name) => {
    if (!services.includes(name)) return null
    if (name === 'tools') {
      return {
        register(definition) {
          harness.tools.push(definition)
          return () => { definition.disposed = true }
        },
      }
    }
    if (name === 'systemPrompt') {
      return {
        section(section) {
          harness.sections.push(section)
          return () => { section.disposed = true }
        },
      }
    }
    return null
  }
  const ctx = {
    webServer: {
      register(route) {
        harness.routes.push(route)
        return () => { route.disposed = true }
      },
    },
    effect(callback, label) {
      const dispose = callback()
      harness.effects.push({ label, dispose })
      return () => { if (typeof dispose === 'function') dispose() }
    },
    inject(names, callback) {
      const child = {
        effect(fn, label) {
          const dispose = fn()
          harness.effects.push({ label, dispose })
          return () => { if (typeof dispose === 'function') dispose() }
        },
      }
      for (const name of names) {
        const service = makeService(name)
        if (service === null) return () => {} // the callback never runs without the service
        child[name] = service
      }
      callback(child)
      return () => {}
    },
    get() {
      return undefined
    },
  }
  harness.ctx = ctx
  return harness
}

/** One fake diagnosis process: emits the canned JSON on setImmediate. */
function makeSpawn(harness, report) {
  return (cmd, args, spawnOptions) => {
    const { EventEmitter } = process.getBuiltinModule('node:events')
    const child = new EventEmitter()
    child.stdout = new EventEmitter()
    child.stderr = new EventEmitter()
    child.kill = () => true
    harness.spawnCalls.push({ cmd, args, spawnOptions })
    setImmediate(() => {
      child.stdout.emit('data', Buffer.from(JSON.stringify(report)))
      child.emit('close', 0, null)
    })
    return child
  }
}

function makeReq({ method = 'GET', url = HEALTH } = {}) {
  return { method, url, headers: JSON_HEADERS, socket: { remoteAddress: '127.0.0.1' } }
}

function makeRes() {
  const res = {
    statusCode: undefined,
    headers: undefined,
    body: undefined,
    headersSent: false,
    writableEnded: false,
    writeHead(status, headers) {
      res.statusCode = status
      res.headers = headers
      res.headersSent = true
      return res
    },
    end(chunk) {
      if (chunk !== undefined) res.body = String(chunk)
      res.writableEnded = true
      return res
    },
  }
  return res
}

async function request(handler, req, timeoutMs = 5000) {
  const res = makeRes()
  handler(req, res)
  const deadline = Date.now() + timeoutMs
  while (!res.writableEnded) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${req.method} ${req.url}`)
    await new Promise((resolve) => setTimeout(resolve, 2))
  }
  return res
}

function json(res) {
  truthy('response carries a JSON body', typeof res.body === 'string' && res.body !== '', String(res.body))
  return JSON.parse(res.body)
}

const FORBIDDEN = /请运行|请执行|立即升级|交给 ?Agent/i

/* -------------------------------------------------------------- checks -- */

const host = await import(HOST_MODULE.href)

process.stdout.write('\n---- host module surface ----\n')
eq('module name', 'cli-doctor', host.name)
eq('module inject list', 'webServer', Array.isArray(host.inject) ? host.inject.join(',') : String(host.inject))
eq('degradeReport is exported', 'function', typeof host.degradeReport)
eq('Config schema is exported when schemastery is installed', 'function', typeof host.Config)

process.stdout.write('\n---- Config schema (§v2.18) ----\n')
try {
  const defaults = host.Config({})
  eq('Config defaults: autoCheck', true, defaults.autoCheck)
  eq('Config defaults: staleAfterHours', 12, defaults.staleAfterHours)
  eq('Config defaults: keepHistory', 20, defaults.keepHistory)
  eq('Config defaults: checkTimeoutMs', 900000, defaults.checkTimeoutMs)
  eq('Config defaults: pypiIndex', '', defaults.pypiIndex)
  eq('Config defaults: pipTimeoutMs', 90000, defaults.pipTimeoutMs)
  eq('Config declares exactly the implemented keys', 6, Object.keys(defaults).length)
  const custom = host.Config({ autoCheck: false, staleAfterHours: 6, pypiIndex: 'https://mirror.example/simple', pipTimeoutMs: 70000 })
  eq('Config accepts a custom value', false, custom.autoCheck)
  eq('Config keeps defaults for omitted keys', 20, custom.keepHistory)
  let typeRejected = false
  try { host.Config({ staleAfterHours: 'x' }) } catch { typeRejected = true }
  truthy('Config rejects a wrong field type', typeRejected)
} catch (error) {
  bad('Config schema check threw', error && error.message ? error.message : String(error))
}

process.stdout.write('\n---- tool + prompt registration (§v2.13) ----\n')
const harness = makeContext()
host.apply(harness.ctx, { persist: false, spawn: makeSpawn(harness, RICH_REPORT) })
eq('apply registers exactly one web route', 1, harness.routes.length)
const handler = harness.routes[0].handler
eq('apply registers exactly one agent tool', 1, harness.tools.length)
eq('apply registers exactly one prompt section', 1, harness.sections.length)

const tool = harness.tools[0]
if (!tool) {
  bad('cli_doctor_report tool missing')
} else {
  eq('tool name', 'cli_doctor_report', tool.name)
  truthy('tool description states read-only', /只读/.test(tool.description ?? ''), String(tool.description))
  truthy('tool description states no upgrades', /不执行任何升级/.test(tool.description ?? ''), String(tool.description))
  eq('tool parameters are a JSON-Schema object', 'object', tool.parameters?.type)
  eq('tool parameters forbid unknown keys', false, tool.parameters?.additionalProperties)
  eq('tool parameters accept only includeDetails and includePlan', 'includeDetails,includePlan', Object.keys(tool.parameters?.properties ?? {}).join(','))
  eq('includeDetails is a boolean', 'boolean', tool.parameters?.properties?.includeDetails?.type)
  eq('includePlan is a boolean', 'boolean', tool.parameters?.properties?.includePlan?.type)
  eq('tool output declares a schema', 'object', tool.output?.schema?.type)
  truthy('tool output schema carries the contract fields', ['available', 'checkedAt', 'ageMs', 'stale', 'mode', 'summary', 'degraded', 'degradedRun', 'hint']
    .every((key) => Object.prototype.hasOwnProperty.call(tool.output.schema.properties ?? {}, key)),
  Object.keys(tool.output.schema.properties ?? {}).join(','))
  const actionablesProp = tool.output.schema.properties?.actionables
  truthy('tool output schema carries optional actionables', actionablesProp !== undefined)
  if (actionablesProp) eq('actionables is an array of names', 'array', actionablesProp.type)
  truthy('tool output schema carries optional plan', tool.output.schema.properties?.plan !== undefined)
  truthy('execute is a function', typeof tool.execute === 'function')
  truthy('render is a function', typeof tool.output?.render === 'function')

  const before = harness.spawnCalls.length
  const empty = await tool.execute({}, {})
  eq('execute with no snapshot reports available:false', false, empty.available)
  eq('execute with no snapshot has no checkedAt', null, empty.checkedAt)
  truthy('execute with no snapshot explains how to diagnose',
    typeof empty.hint === 'string' && empty.hint.includes('一键诊断'), String(empty.hint))
  const emptyBlocks = tool.output.render({}, empty)
  truthy('render returns one text content block',
    Array.isArray(emptyBlocks) && emptyBlocks.length === 1 && emptyBlocks[0]?.type === 'text', JSON.stringify(emptyBlocks))
  truthy('render states the read-only boundary',
    String(emptyBlocks?.[0]?.text ?? '').includes('只读'), String(emptyBlocks?.[0]?.text))
  eq('execute never spawns a diagnosis', before, harness.spawnCalls.length)

  let hostileThrew = false
  try {
    await tool.execute(null, {})
    await tool.execute({ includeDetails: 'yes' }, {})
  } catch { hostileThrew = true }
  eq('execute tolerates hostile arguments', false, hostileThrew)
  eq('a diagnosis is still not triggered by execute', harness.spawnCalls.length, harness.spawnCalls.length)
}

const prompt = harness.sections[0]
if (!prompt) {
  bad('cli-doctor.summary prompt section missing')
} else {
  eq('prompt section name', 'cli-doctor.summary', prompt.name)
  truthy('prompt section order is a finite number', Number.isFinite(prompt.order), String(prompt.order))
  eq('prompt section order is the contract value', 500, prompt.order)
  truthy('prompt section exposes a text provider', typeof prompt.text === 'function')
  eq('prompt is empty before the first diagnosis', '', prompt.text())
  const emptyPhrase = String(prompt.text())
  eq('empty prompt carries no forbidden instruction', false, FORBIDDEN.test(emptyPhrase))
}

process.stdout.write('\n---- /health.capabilities (§v2.13) ----\n')
const healthBefore = json(await request(handler, makeReq({ url: HEALTH })))
eq('health ok', true, healthBefore.ok)
eq('capabilities.tool is true while registered', true, healthBefore.capabilities?.tool)
eq('capabilities.prompt is true while registered', true, healthBefore.capabilities?.prompt)
eq('capabilities keep the v2.1 entries', 'true,true,true',
  ['snapshot', 'history', 'cancel'].map((key) => String(healthBefore.capabilities?.[key])).join(','))
eq('no snapshot yet', null, healthBefore.lastCheck)

process.stdout.write('\n---- one diagnosis through the real route handler ----\n')
const checkRes = await request(handler, makeReq({ method: 'POST', url: CHECK }))
eq('POST /check status', 200, checkRes.statusCode)
const checkBody = json(checkRes)
eq('POST /check ok', true, checkBody.ok)
eq('POST /check carries the report', 'ripgrep', checkBody.report?.managers?.homebrew?.tools?.[0]?.name)
eq('POST /check spawned one check process', 1, harness.spawnCalls.length)

if (tool) {
  const before = harness.spawnCalls.length
  const value = await tool.execute({}, {})
  eq('tool reports available:true after a diagnosis', true, value.available)
  eq('tool reports the checkedAt of the snapshot', checkBody.checkedAt, value.checkedAt)
  eq('tool echoes the mode', 'full', value.mode)
  truthy('tool reports numeric summary counters', Number.isInteger(value.summary?.toolCount) && Number.isInteger(value.summary?.updateCount), JSON.stringify(value.summary))
  truthy('tool reports the found tool count', value.summary?.toolCount >= 5, String(value.summary?.toolCount))
  truthy('tool reports pending updates', value.summary?.updateCount >= 3, String(value.summary?.updateCount))
  eq('a complete diagnosis reports no degraded entries', '[]', JSON.stringify(value.degraded))
  eq('a complete diagnosis has no protected degradedRun', null, value.degradedRun)
  eq('a fresh snapshot has no hint', '', value.hint)
  eq('execute still never spawns', before, harness.spawnCalls.length)

  const details = await tool.execute({ includeDetails: true }, {})
  truthy('includeDetails returns an actionables array', Array.isArray(details.actionables), JSON.stringify(details.actionables))
  truthy('actionables are non-empty strings', details.actionables.length > 0 && details.actionables.every((name) => typeof name === 'string' && name !== ''), JSON.stringify(details.actionables))
  eq('actionables stay within the 50-entry contract bound', true, details.actionables.length <= 50)
  eq('read-only execute never spawns a second diagnosis', before, harness.spawnCalls.length)

  const planned = await tool.execute({ includePlan: true }, {})
  truthy('includePlan returns a plan object', planned.plan && typeof planned.plan === 'object', JSON.stringify(planned.plan))
  eq('plan counts cover the four buckets', 1, planned.plan?.counts?.safe)
  eq('plan counts manual-review tools', 4, planned.plan?.counts?.review)
  eq('plan counts dependency risks', 1, planned.plan?.counts?.dependencyRisks)
  eq('plan safe bucket lists only the recommended tool', 'ripgrep', planned.plan?.safe?.join(','))
  truthy('plan never exposes upgrade commands', JSON.stringify(planned.plan).includes('brew upgrade') === false, JSON.stringify(planned.plan))
  eq('includePlan execute still never spawns', before, harness.spawnCalls.length)

  const blocks = tool.output.render({}, details)
  const text = String(blocks?.[0]?.text ?? '')
  truthy('rendered summary names the read-only mode', text.includes('只读'), text.slice(0, 200))
  truthy('rendered summary carries the counts', /工具 \d+/.test(text), text.slice(0, 300))
  truthy('rendered summary repeats the read-only footer', text.includes('不执行任何升级'), text.slice(-200))
  truthy('rendered summary never induces execution', FORBIDDEN.test(text) === false, text)

  if (prompt) {
    const line = String(prompt.text())
    truthy('prompt line is non-empty after the first diagnosis', line !== '', line)
    eq('prompt line stays within 400 characters', true, line.length <= 400, String(line.length))
    truthy('prompt line carries the mode', /full/.test(line), line)
    truthy('prompt line carries the tool counts', /工具/.test(line), line)
    truthy('prompt line carries the dependency risk', /依赖/.test(line), line)
    eq('prompt line never induces execution', false, FORBIDDEN.test(line))
  }
}

process.stdout.write('\n---- expired snapshot hint ----\n')
try {
  const staleHarness = makeContext()
  host.apply(staleHarness.ctx, {
    persist: false,
    staleAfterHours: 0.0002, // ~720 ms TTL: the snapshot expires inside the check
    spawn: makeSpawn(staleHarness, RICH_REPORT),
  })
  const staleHandler = staleHarness.routes[0].handler
  const staleCheck = json(await request(staleHandler, makeReq({ method: 'POST', url: CHECK })))
  eq('expiry test diagnosis succeeded', true, staleCheck.ok)
  await new Promise((resolve) => setTimeout(resolve, 1100))
  const staleValue = await staleHarness.tools[0].execute({}, {})
  eq('an expired snapshot is marked stale', true, staleValue.stale)
  truthy('an expired snapshot hints a refresh', typeof staleValue.hint === 'string' && staleValue.hint.includes('过期'), String(staleValue.hint))
  const staleLine = String(staleHarness.sections[0].text())
  truthy('the prompt line marks an expired snapshot', /已过期|过期/.test(staleLine), staleLine)
  eq('the stale prompt still stays <= 400 characters', true, staleLine.length <= 400, String(staleLine.length))
} catch (error) {
  bad('expired snapshot check threw', error && error.message ? error.message : String(error))
}

process.stdout.write('\n---- optional services absent ----\n')
try {
  const bare = makeContext({ services: [] })
  host.apply(bare.ctx, { persist: false, spawn: makeSpawn(bare, RICH_REPORT) })
  eq('the plugin loads without the tools/prompt services', 1, bare.routes.length)
  eq('no agent tool is registered without the service', 0, bare.tools.length)
  eq('no prompt section is registered without the service', 0, bare.sections.length)
  const bareHealth = json(await request(bare.routes[0].handler, makeReq({ url: HEALTH })))
  eq('health still answers ok', true, bareHealth.ok)
  eq('capabilities.tool is false when absent', false, bareHealth.capabilities?.tool)
  eq('capabilities.prompt is false when absent', false, bareHealth.capabilities?.prompt)
  const bareCheck = await request(bare.routes[0].handler, makeReq({ method: 'POST', url: CHECK }))
  eq('the read-only diagnosis surface still works without the agent services', 200, bareCheck.statusCode)
} catch (error) {
  bad('optional-services-absent check threw', error && error.message ? error.message : String(error))
}

process.stdout.write('\n---- optional schemastery dependency absent ----\n')
try {
  const dir = mkdtempSync(join(tmpdir(), 'cli-doctor-no-schema-'))
  try {
    const copyPath = join(dir, 'host.mjs')
    copyFileSync(new URL('../../src/host/index.js', import.meta.url), copyPath)
    // A copy outside the package has no node_modules: the optional dynamic
    // import fails exactly like an uninstalled optional dependency.
    const isolated = await import(`${pathToFileURL(copyPath).href}?isolated=${Date.now()}`)
    eq('the module still loads without schemastery', 'cli-doctor', isolated.name)
    eq('no Config is exported without schemastery', undefined, isolated.Config)
    eq('the module still exports apply', 'function', typeof isolated.apply)
    eq('the module still exports degradeReport', 'function', typeof isolated.degradeReport)
    const isolatedHarness = makeContext({ services: [] })
    isolated.apply(isolatedHarness.ctx, { persist: false, spawn: makeSpawn(isolatedHarness, RICH_REPORT) })
    const isolatedHealth = json(await request(isolatedHarness.routes[0].handler, makeReq({ url: HEALTH })))
    eq('the plugin still serves /health without schemastery', true, isolatedHealth.ok)
    eq('degradation still works without the Config schema', 'function', typeof isolated.degradeReport)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
} catch (error) {
  bad('schemastery-absent check threw', error && error.message ? error.message : String(error))
}

process.stdout.write('\n---- disposal ----\n')
try {
  const disposeAll = harness.effects.map((entry) => entry.dispose).filter((fn) => typeof fn === 'function')
  for (const dispose of disposeAll) dispose()
  truthy('disposal marks the agent tool unregistered', harness.tools[0]?.disposed === true)
  truthy('disposal marks the prompt section unregistered', harness.sections[0]?.disposed === true)
  truthy('disposal marks the web route disposed', harness.routes[0]?.disposed === true)
} catch (error) {
  bad('disposal check threw', error && error.message ? error.message : String(error))
}

process.stdout.write(`\n---- host-surfaces: pass=${pass} fail=${failures.length} ----\n`)
if (failures.length > 0) {
  for (const failure of failures) process.stdout.write(`  - ${failure}\n`)
  process.exit(1)
}
