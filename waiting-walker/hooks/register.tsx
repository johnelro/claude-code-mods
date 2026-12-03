import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Finished, Job } from '../types'

const jobs = atom({ plugin: 'waiting-walker', key: 'jobs' } as const, [] as Job[])
const finished = atom({ plugin: 'waiting-walker', key: 'finished' } as const, null as Finished | null)
const now = atom({ plugin: 'waiting-walker', key: 'now' } as const, 0)

const ORANGE = '#D97757'
const HOLE = '#1e1e1e'
const U = 4                      // one pixel of the mascot, in CSS pixels
const TRACK = 200                // how far it walks
const STALE_MS = 4 * 3600_000    // a job never heard of again is dropped after this

// The mascot, 11 x 5 pixels of body (eyes are drawn on top as holes), legs under it.
const BODY = ['.#########.', '.#########.', '###########', '###########', '.#########.']
const EYES = [3, 7]
const LEGS_A = [1, 7]
const LEGS_B = [3, 9]

const rect = (x: number, y: number, w: number, hgt: number) =>
  `<rect x="${x * U}" y="${y * U}" width="${w * U}" height="${hgt * U}"/>`

function mascot(): string {
  const body = BODY.map((row, y) => [...row.matchAll(/#+/g)].map(m => rect(m.index ?? 0, y, m[0].length, 1)).join('')).join('')
  const legs = (cols: number[], cls: string) => `<g class="${cls}">${cols.map(c => rect(c, 5, 1, 2)).join('')}</g>`
  return `<g fill="${ORANGE}">${legs(LEGS_A, 'la')}${legs(LEGS_B, 'lb')}${body}</g>` +
    `<g class="eyes" fill="${HOLE}">${EYES.map(c => rect(c, 1, 1, 2)).join('')}</g>`
}

const W = 11 * U
const D = TRACK - W
// Walks right (6-44%), stops, blinks and looks back, walks left (56-94%), blinks, looks right again.
const WALKING = `<svg xmlns="http://www.w3.org/2000/svg" width="${TRACK}" height="36" viewBox="0 0 ${TRACK} 36" shape-rendering="crispEdges"><style>
.w{animation:w 8s linear infinite}
@keyframes w{0%,6%{transform:translate(0px,4px)}44%,56%{transform:translate(${D}px,4px)}94%,100%{transform:translate(0px,4px)}}
.la,.lb{animation:s .5s steps(1) infinite}.lb{animation-delay:-.25s}
@keyframes s{0%{transform:translateY(0px)}50%{transform:translateY(-${U}px)}}
.eyes{transform-box:fill-box;transform-origin:center;animation:e 8s steps(1) infinite}
@keyframes e{0%{transform:translateX(2px)}44%{transform:translateX(0px)}48%{transform:translateX(0px) scaleY(.2)}50%{transform:translateX(0px)}52%{transform:translateX(-2px)}94%{transform:translateX(0px)}97%{transform:translateX(0px) scaleY(.2)}99%{transform:translateX(2px)}}
@media (prefers-reduced-motion: reduce){.w,.la,.lb,.eyes{animation:none}}
</style><g class="w" transform="translate(0 4)">${mascot()}</g></svg>`

// Done: one hop, then it stands still until the row goes away.
const HOPPING = `<svg xmlns="http://www.w3.org/2000/svg" width="${TRACK}" height="36" viewBox="0 0 ${TRACK} 36" shape-rendering="crispEdges"><style>
.h{animation:h .7s ease-out 1}
@keyframes h{0%,100%{transform:translate(0px,6px)}40%{transform:translate(0px,0px)}}
</style><g class="h" transform="translate(0 6)">${mascot()}</g></svg>`

// The terminal has no pictures or CSS: the same pixels in half-block characters, two pixel rows a line,
// moved one column per tick. Like the picture it steps, looks where it walks, blinks at each end and hops when done.
const HALF = [' ', '▄', '▀', '█']   // by top pixel * 2 + bottom pixel
const STEP_MS = 250
const SPAN = 12                  // columns it walks
const PAUSE = 4                  // ticks it stands at each end

function blocks(t: number, walking: boolean, hop = false): string {
  const step = Math.floor(t / STEP_MS)
  const i = step % (2 * (SPAN + PAUSE))     // right for SPAN, pause, left for SPAN, pause
  const right = i < SPAN
  const left = i >= SPAN + PAUSE && i < 2 * SPAN + PAUSE
  const moving = walking && (right || left)
  const pos = !walking ? 0 : right ? i : left ? 2 * SPAN + PAUSE - i : i < SPAN + PAUSE ? SPAN : 0
  const look = moving ? (right ? 1 : -1) : 0
  const blink = walking && !moving && (i - SPAN) % (SPAN + PAUSE) === 1     // the second tick of each pause
  const lifted = moving ? (step % 2 ? LEGS_A : LEGS_B) : []                 // that pair is one pixel shorter
  const pixel = (x: number, y: number) => y < 5
    ? BODY[y]?.[x] === '#' && !(EYES.includes(x - look) && (y === 2 || (y === 1 && !blink)))
    : y < 7 && [...LEGS_A, ...LEGS_B].includes(x) && (y === 5 || !lifted.includes(x))
  const top = hop ? 0 : -1                  // standing, an empty pixel row above it; hopping, up one pixel
  return [0, 1, 2, 3].map(r => {
    const y = top + 2 * r
    const line = Array.from({ length: 11 }, (_, x) => HALF[(pixel(x, y) ? 2 : 0) + (pixel(x, y + 1) ? 1 : 0)]).join('')
    return (' '.repeat(pos) + line).padEnd(SPAN + 11)
  }).join('\n')
}

function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
    : `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`
}

let ticker: { cancel: () => void } | undefined     // starts over when the mod reloads

function stopTicker() {
  ticker?.cancel()
  ticker = undefined
}

// Each step: the terminal mascot and the timer move on, and jobs nobody heard of for hours are dropped.
function startTicker($: EngineInterface) {
  if (ticker) return
  ticker = $.clock.every(STEP_MS, () => {
    void tick($)
  })
}

async function tick($: EngineInterface) {
  const t = await $.clock.now()
  await update($, now, () => t)
  if ((await read($, jobs)).some(j => t - j.start > STALE_MS)) {
    await update($, jobs, l => l.filter(j => t - j.start <= STALE_MS))
  }
  if (!(await read($, jobs)).length && !(await read($, finished))) stopTicker()
}

async function finish($: EngineInterface, ids: string[]) {
  const done = (await read($, jobs)).filter(j => ids.includes(j.id))
  if (!done.length) return
  const t = await $.clock.now()
  const last = done[done.length - 1]
  if (!last) return
  await update($, jobs, l => l.filter(j => !ids.includes(j.id)))
  await update($, finished, () => ({ desc: last.desc, secs: Math.round((t - last.start) / 1000), at: t }))
  startTicker($)
  $.clock.after(6000, () => {
    void clearFinished($)
  })
}

async function clearFinished($: EngineInterface) {
  const f = await read($, finished)
  if (f && (await $.clock.now()) - f.at >= 5500) await update($, finished, () => null)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    if ((await read($, jobs)).length) startTicker($)     // after a reload the timer starts over
    return r
  })

  // A command sent to the background (or moved there with Ctrl+B): start walking.
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    const id = (ran.result as { backgroundTaskId?: string } | undefined)?.backgroundTaskId
    if (id) {
      const t = await $.clock.now()
      const desc = (e.description || e.command).replace(/\s+/g, ' ').slice(0, 70)
      await update($, jobs, l => [...l.filter(j => j.id !== id), { id, desc, start: t }])
      await update($, now, () => t)
      startTicker($)
    }
    return ran
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'TaskStop' }, async ($, e, next) => {
    const ran = await next(e)
    const id = e.task_id ?? e.shell_id
    if (id) await finish($, [id])
    return ran
  }).catch(($, e, next) => next(e))

  // The job's "finished" notification: hop, say so, disappear.
  on('prompt.submit', async ($, e, next) => {
    if (e.origin?.kind === 'task-notification' || e.text.includes('<task-notification>')) {
      await finish($, [...e.text.matchAll(/<task-id>([^<]+)<\/task-id>/g)].map(m => m[1] ?? ''))
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, jobs)
    const fin = await read($, finished)
    if (!list.length && !fin) return next(e)
    const t = await read($, now)
    const title = list.length ? 'Claude is waiting…' : `✅ ${fin?.desc} finished · ${clock((fin?.secs ?? 0) * 1000)}`
    const lines = list.map(j => `${j.desc} · ${clock(t - j.start)}`)
    const alt = list.length ? 'Claude walking back and forth while it waits' : 'Claude hopping: the job is done'

    if (e.surface === 'vscode' || e.surface === 'desktop') {
      const { Box, Text, Svg } = $.ui.resolve(e)
      return (
        <Box flexDirection="row" alignItems="center" gap={2}>
          <Svg key={list.length ? 'walk' : 'hop'} source={list.length ? WALKING : HOPPING} alt={alt} width={TRACK} height={36} />
          <Box flexDirection="column">
            <Text bold>{title}</Text>
            {lines.map(l => <Text key={l.split(' · ')[0]} dimColor>{l}</Text>)}
          </Box>
        </Box>
      )
    }
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" gap={2}>
        {/* the mascot never shrinks (its lines would wrap and break the drawing): long text wraps in its own column */}
        <Box flexShrink={0}>
          <Text color={ORANGE}>{blocks(t, list.length > 0, !list.length && !!fin && t - fin.at < 2 * STEP_MS)}</Text>
        </Box>
        <Box flexDirection="column" flexShrink={1}>
          <Text bold>{title}</Text>
          {lines.map(l => <Text key={l.split(' · ')[0]} dimColor>{l}</Text>)}
        </Box>
      </Box>
    )
  })
}
