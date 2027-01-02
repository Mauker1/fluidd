import { consola } from 'consola'
import type { ActionTree } from 'vuex'
import { SocketActions } from '@/api/socketActions'
import getFilePaths from '@/util/get-file-paths'
import { isMoonrakerNotFoundError } from '@/util/is-moonraker-error'
import type { RootState } from '../types'
import type { ScheduledPrintsState } from './types'

let lastRefreshId = 0

export const actions = {
  async reset({ commit }) {
    // Drops the answer of a refresh still running
    lastRefreshId++
    commit('setReset')
  },

  async init({ dispatch }) {
    await dispatch('refresh')
  },

  async refresh({ commit, dispatch }) {
    const refreshId = ++lastRefreshId

    try {
      // The scheduler being stopped is an answer here, while listing its jobs would be an error
      const { connected } = await SocketActions.serverScheduledPrintsStatus()
      const schedule = connected ? await SocketActions.serverScheduledPrintsList() : null

      if (refreshId !== lastRefreshId) return

      if (schedule) {
        commit('setSchedule', schedule)
        dispatch('updateJobsMetadata')
      } else {
        commit('setDisconnected')
      }
    } catch (error) {
      consola.debug('[ScheduledPrints] refresh failed', error)

      if (refreshId === lastRefreshId) {
        commit('setDisconnected')
      }
    }
  },

  async updateJobsMetadata({ state, rootState }) {
    const pathFilenames = new Set(
      state.jobs.filter(job => job.state === 'scheduled').map(job => job.filename)
    )

    for (const pathFilename of pathFilenames) {
      const { rootPath, filename } = getFilePaths(pathFilename, 'gcodes')

      const pathContent = rootState.files.pathContent[rootPath]

      if (pathContent == null || !pathContent.files.some(file => file.filename === filename)) {
        SocketActions.serverFilesMetadata(pathFilename, { suppressError: isMoonrakerNotFoundError })
      }
    }
  },

  /** How a started print went, and how long the printer needs before one, come from its history */
  async onHistoryChange({ state, dispatch }) {
    if (state.connected) {
      await dispatch('refresh')
    }
  }
} satisfies ActionTree<ScheduledPrintsState, RootState>
