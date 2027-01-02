type FileResponse = Moonraker.ScheduledPrints.FileResponse
type FileTool = Moonraker.ScheduledPrints.FileTool
type FilamentShortage = Moonraker.ScheduledPrints.FilamentShortage
type Nozzle = Moonraker.ScheduledPrints.Nozzle
type NozzleMismatch = Moonraker.ScheduledPrints.NozzleMismatch
type SetupTime = Moonraker.ScheduledPrints.SetupTime

/** The toolhead each slot of a file prints from */
export type ToolheadMap = Partial<Record<number, number>>

export interface PrintProjection {
  startAt: number
  finish: number
  finishFrom: number
  finishTo: number
  includesSetup: boolean
}

const SAME_DIAMETER_WITHIN_MM = 0.001

export const isMapApplicable = (file: FileResponse): boolean =>
  file.plan.applicable && file.tools.length > 0 && file.loaded.length > 0

export const getPlannedMap = (file: FileResponse): ToolheadMap =>
  Object.fromEntries(file.plan.assignments.map(({ slot, toolhead }) => [slot, toolhead]))

/** The slots whose toolhead holds another material than the file was sliced for */
export const getMaterialMismatches = (file: FileResponse, map: ToolheadMap): FileTool[] => {
  const normalize = (material: string) => material.trim().toUpperCase()

  return file.tools.filter(tool => {
    const loaded = file.loaded.find(({ index }) => index === map[tool.slot])

    return (
      loaded != null &&
      tool.filament_type !== '' &&
      normalize(tool.filament_type) !== normalize(loaded.filament_type)
    )
  })
}

/** Added up per toolhead, because two slots on one spool take from the same spool */
export const getFilamentShortages = (file: FileResponse, map: ToolheadMap): FilamentShortage[] => {
  const needed = new Map<number, number>()

  for (const tool of file.tools) {
    // Without a map the file prints with its own numbering
    const toolhead = isMapApplicable(file) ? map[tool.slot] : tool.slot

    if (toolhead != null) {
      needed.set(toolhead, (needed.get(toolhead) ?? 0) + tool.used_grams)
    }
  }

  return file.filament_left
    .map(({ toolhead, grams }) => ({
      toolhead,
      left: grams,
      needed: needed.get(toolhead) ?? 0
    }))
    .filter(shortage => shortage.needed > shortage.left)
}

const isNozzleSuited = (file: FileResponse, tool: FileTool, nozzle: Nozzle): boolean =>
  (file.nozzle_diameter === 0 ||
    Math.abs(file.nozzle_diameter - nozzle.diameter) <= SAME_DIAMETER_WITHIN_MM) &&
  (nozzle.high_flow || !tool.high_flow)

/** One size for the whole file, and high flow only where a slot needs it */
export const getNozzleMismatches = (file: FileResponse, map: ToolheadMap): NozzleMismatch[] => {
  if (!isMapApplicable(file)) return []

  return file.nozzles.flatMap(nozzle => {
    const unsuited = file.tools.filter(
      tool => map[tool.slot] === nozzle.toolhead && !isNozzleSuited(file, tool, nozzle)
    )

    if (unsuited.length === 0) return []

    return {
      ...nozzle,
      slots_needing_high_flow: nozzle.high_flow
        ? []
        : unsuited.filter(tool => tool.high_flow).map(tool => tool.slot)
    }
  })
}

export const getProjection = (
  startAt: number,
  estimatedSeconds: number,
  setup: SetupTime | null
): PrintProjection => ({
  startAt,
  finish: startAt + (setup?.typical ?? 0) + estimatedSeconds,
  finishFrom: startAt + (setup?.shortest ?? 0) + estimatedSeconds,
  finishTo: startAt + (setup?.longest ?? 0) + estimatedSeconds,
  includesSetup: setup != null
})

/** What a `datetime-local` input holds: the browser's own time, without a time zone */
export const toDateTimeLocal = (epochSeconds: number): string => {
  const date = new Date(epochSeconds * 1000)
  const pad = (value: number) => value.toString().padStart(2, '0')

  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')

  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export const fromDateTimeLocal = (value: string): number | null => {
  const milliseconds = new Date(value).getTime()

  return Number.isNaN(milliseconds) ? null : milliseconds / 1000
}

const MOONRAKER_PORTS = new Set(['7125', '7130'])

/** The scheduler's own page is on the printer's web server, which is not on Moonraker's port */
export const getSchedulerPageUrl = (apiUrl: string): string => {
  const url = new URL(apiUrl)

  if (MOONRAKER_PORTS.has(url.port)) {
    url.port = ''
  }

  return `${url.origin}/print-scheduler/`
}
