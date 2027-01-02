import type { ScheduledPrintsState } from './types'

export const createState = (): ScheduledPrintsState => {
  return {
    connected: null,
    jobs: [],
    setup: null
  }
}
