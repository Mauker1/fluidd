import type { GetterTree } from 'vuex'
import getFilePaths from '@/util/get-file-paths'
import type { RootState } from '../types'
import type { ScheduledPrintsState, ScheduledPrintWithAppFile } from './types'

const isPending = (job: Moonraker.ScheduledPrints.Job) =>
  job.state === 'scheduled' || job.state === 'starting'

const settledAt = (job: Moonraker.ScheduledPrints.Job) => job.decided_at ?? job.start_at

export const getters = {
  getJobsWithFiles: (state, getters, rootState, rootGetters) => {
    return state.jobs.map((job): ScheduledPrintWithAppFile => {
      const { rootPath, filename } = getFilePaths(job.filename, 'gcodes')

      return {
        ...job,
        file: rootGetters['files/getFile'](rootPath, filename)
      }
    })
  },

  /** Soonest first, the ones waiting for an answer before the others */
  getPendingJobs: (state, getters): ScheduledPrintWithAppFile[] => {
    const jobs: ScheduledPrintWithAppFile[] = getters.getJobsWithFiles

    return jobs
      .filter(isPending)
      .sort(
        (a, b) => +(b.hold_reason != null) - +(a.hold_reason != null) || a.start_at - b.start_at
      )
  },

  /** Newest first */
  getSettledJobs: (state, getters): ScheduledPrintWithAppFile[] => {
    const jobs: ScheduledPrintWithAppFile[] = getters.getJobsWithFiles

    return jobs.filter(job => !isPending(job)).sort((a, b) => settledAt(b) - settledAt(a))
  }
} satisfies GetterTree<ScheduledPrintsState, RootState>
