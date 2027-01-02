import type { Module } from 'vuex'
import type { RootState } from '../types'
import { actions } from './actions'
import { getters } from './getters'
import { mutations } from './mutations'
import { createState } from './state'
import type { ScheduledPrintsState } from './types'

export const scheduledPrints = {
  namespaced: true,
  state: createState,
  getters,
  actions,
  mutations
} satisfies Module<ScheduledPrintsState, RootState>
