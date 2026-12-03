/** A background command Claude is waiting for. */
export type Job = { id: string; desc: string; start: number }
/** The job that just finished, shown for a few seconds. */
export type Finished = { desc: string; secs: number; at: number }

declare module 'claude-code' {
  interface PluginState {
    'waiting-walker': { jobs: Job[]; finished: Finished | null; now: number }
  }
}
