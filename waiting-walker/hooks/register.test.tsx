import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'waiting-walker',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 48,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 48 },
    view: {},
  },
} as const

test('walks while a background job runs, then says it finished', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  let clock = 1_000
  on('clock.now', () => ({ value: (clock += 1_000) }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('tool.call', () => ({ result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'job1' } }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })

  // nothing running: the band is left to the engine
  let ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  await ui.unmount()

  await $.tool.call({ tool: 'Bash', command: 'python3 tests/run_tests.py', description: 'Full test suite', run_in_background: true })
  for (const surface of ["vscode", "terminal"] as const) {
    const band = await $.ui.mount({ ...BAND, surface })
    expect((await band.find({ type: 'Text', text: /Claude is waiting/ }))?.text).toBe('Claude is waiting…')
    expect((await band.find({ type: 'Text', text: /Full test suite/ }))?.text).toMatch(/^Full test suite · (\d+m )?\d+s$/)
    await band.unmount()
  }

  await $.prompt.submit({ text: '<task-notification><task-id>job1</task-id><status>completed</status></task-notification>', origin: { kind: 'task-notification' } } as never)
  ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  expect((await ui.find({ type: 'Text', text: /finished/ }))?.text).toMatch(/^✅ Full test suite finished · (\d+m )?\d+s$/)
  await ui.unmount()
})

// The terminal has no CSS animation: the block mascot itself must move as time passes.
test('walks in the terminal too', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  let clock = 1_000
  on('clock.now', () => ({ value: (clock += 1_000) }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('tool.call', () => ({ result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'job1' } }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const mascot = async () => {
    const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
    const text = (await band.find({ type: 'Text', text: /█/ }))?.text
    await band.unmount()
    return text
  }
  await $.tool.call({ tool: 'Bash', command: 'sleep 9', description: 'Job', run_in_background: true })
  const before = await mascot()
  await $.tool.call({ tool: 'Bash', command: 'sleep 9', description: 'Job', run_in_background: true }) // moves `now` on
  const after = await mascot()
  expect(before).toMatch(/█/)
  expect(before?.split('\n')).toHaveLength(4)     // 7 pixel rows (body and legs), two a line
  expect(after).not.toBe(before)
})
