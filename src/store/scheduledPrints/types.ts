import type { AppFile, AppFileWithMeta } from '@/store/files/types'

export interface ScheduledPrintsState {
  /** Null until the scheduler was asked for the first time */
  connected: boolean | null
  jobs: readonly Moonraker.ScheduledPrints.ListedJob[]
  setup: Moonraker.ScheduledPrints.SetupTimes | null
}

export interface ScheduledPrintWithAppFile extends Moonraker.ScheduledPrints.ListedJob {
  file?: AppFile | AppFileWithMeta
}
