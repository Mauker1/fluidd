/** Third-party component: https://github.com/Mauker1/B3_Print_Scheduler */
declare namespace Moonraker.ScheduledPrints {
  export type JobState = 'scheduled' | 'starting' | 'started' | 'cancelled'

  export type HoldReason =
    | 'long-silence'
    | 'bed-not-confirmed'
    | 'toolheads-changed'
    | 'map-not-confirmed'

  export type SlotToolhead = [slot: number, toolhead: number]

  export interface SetupTime {
    typical: number
    shortest: number
    longest: number
  }

  export interface SetupTimes {
    overall: SetupTime | null
    levelled: SetupTime | null
    unlevelled: SetupTime | null
  }

  export interface FilamentShortage {
    toolhead: number
    needed: number
    left: number
  }

  export interface Nozzle {
    toolhead: number
    diameter: number
    high_flow: boolean
  }

  export interface NozzleMismatch extends Nozzle {
    slots_needing_high_flow: number[]
  }

  export interface Job {
    job_id: string
    filename: string
    start_at: number
    state: JobState
    level_bed: boolean | null
    record_timelapse: boolean | null
    estimated_seconds: number
    detail: string
    decided_at: number | null
    hold_reason: HoldReason | null
    toolheads_chosen: SlotToolhead[] | null
    nozzle_diameter: number
    high_flow_slots: number[]
  }

  /** A job as listed, with what the scheduler works out about it */
  export interface ListedJob extends Job {
    setup: SetupTime | null
    projected_finish: number | null
    projected_finish_from: number | null
    projected_finish_to: number | null
    overlaps_with: string | null
    printer_says: string | null
    filament_short: FilamentShortage[]
    nozzle_mismatches: NozzleMismatch[]
  }

  export interface ListResponse {
    jobs: ListedJob[]
    setup: SetupTimes
  }

  export interface StatusResponse {
    connected: boolean
    version: string | null
  }

  export interface PrinterResponse {
    print_state: string
    supports_print_preferences: boolean
  }

  export interface FileTool {
    slot: number
    used_grams: number
    filament_type: string
    colour: string
    high_flow: boolean
  }

  export interface LoadedFilament {
    index: number
    filament_type: string
    colour: string
    present: boolean
  }

  export interface FileResponse {
    filename: string
    tools: FileTool[]
    estimated_seconds: number
    nozzle_diameter: number
    plan: {
      assignments: { slot: number; toolhead: number }[]
      problem: string | null
      /** False when the printer does not report what its toolheads hold */
      applicable: boolean
    }
    loaded: LoadedFilament[]
    filament_left: { toolhead: number; grams: number }[]
    nozzles: Nozzle[]
  }

  export interface JobRequest {
    filename: string
    start_at: number
    typed_time: string
    timezone_name: string
    bed_acknowledged: boolean
    level_bed: boolean | null
    record_timelapse: boolean | null
    toolheads_chosen: SlotToolhead[] | null
    /** Slots whose different material was accepted */
    materials_acknowledged: number[]
  }

  /** A refusal is an answer, not an error */
  export interface ChangeResponse {
    job: Job | null
    refused: { message: string } | null
  }
}

declare namespace Moonraker {
  export interface Methods {
    'server.scheduled_prints.status': {
      params: undefined
      result: ScheduledPrints.StatusResponse
    }
    'server.scheduled_prints.list': {
      params: undefined
      result: ScheduledPrints.ListResponse
    }
    'server.scheduled_prints.printer': {
      params: undefined
      result: ScheduledPrints.PrinterResponse
    }
    'server.scheduled_prints.file': {
      params: { filename: string }
      result: ScheduledPrints.FileResponse
    }
    'server.scheduled_prints.add': {
      params: ScheduledPrints.JobRequest
      result: ScheduledPrints.ChangeResponse
    }
    'server.scheduled_prints.update': {
      params: ScheduledPrints.JobRequest & { job_id: string }
      result: ScheduledPrints.ChangeResponse
    }
    'server.scheduled_prints.cancel': {
      params: { job_id: string }
      result: ScheduledPrints.ChangeResponse
    }
  }

  export interface Notifications {
    notify_scheduled_prints_changed: undefined
  }
}
