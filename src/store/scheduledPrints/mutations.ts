import type { MutationTree } from 'vuex'
import { createState } from './state'
import type { ScheduledPrintsState } from './types'

export const mutations = {
  setReset(state) {
    Object.assign(state, createState())
  },

  setDisconnected(state) {
    Object.assign(state, createState(), { connected: false })
  },

  setSchedule(state, payload: Moonraker.ScheduledPrints.ListResponse) {
    state.connected = true
    state.jobs = Object.freeze(payload.jobs)
    state.setup = payload.setup
  }
} satisfies MutationTree<ScheduledPrintsState>
