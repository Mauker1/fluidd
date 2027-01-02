import {
  fromDateTimeLocal,
  getFilamentShortages,
  getMaterialMismatches,
  getNozzleMismatches,
  getPlannedMap,
  getProjection,
  getSchedulerPageUrl,
  toDateTimeLocal
} from '../scheduled-prints'

const tool = (
  slot: number,
  overrides: Partial<Moonraker.ScheduledPrints.FileTool> = {}
): Moonraker.ScheduledPrints.FileTool => ({
  slot,
  used_grams: 10,
  filament_type: 'PLA',
  colour: 'FFFFFF',
  high_flow: false,
  ...overrides
})

const file = (
  overrides: Partial<Moonraker.ScheduledPrints.FileResponse> = {}
): Moonraker.ScheduledPrints.FileResponse => ({
  filename: 'benchy.gcode',
  tools: [tool(0), tool(1)],
  estimated_seconds: 3600,
  nozzle_diameter: 0.4,
  plan: {
    assignments: [
      { slot: 0, toolhead: 2 },
      { slot: 1, toolhead: 3 }
    ],
    problem: null,
    applicable: true
  },
  loaded: [
    { index: 2, filament_type: 'pla ', colour: 'FFFFFF', present: true },
    { index: 3, filament_type: 'PETG', colour: '000000', present: true }
  ],
  filament_left: [],
  nozzles: [],
  ...overrides
})

describe('getPlannedMap', () => {
  it('Keys the toolheads by slot', () => {
    expect(getPlannedMap(file())).toEqual({ 0: 2, 1: 3 })
  })
})

describe('getMaterialMismatches', () => {
  it('Compares materials without case or spaces', () => {
    expect(getMaterialMismatches(file(), { 0: 2, 1: 3 }).map(x => x.slot)).toEqual([1])
  })

  it('Ignores a slot whose material the file does not say', () => {
    const tools = [tool(0, { filament_type: '' })]

    expect(getMaterialMismatches(file({ tools }), { 0: 3 })).toEqual([])
  })
})

describe('getFilamentShortages', () => {
  it('Adds up the slots that print from one spool', () => {
    const filament_left = [{ toolhead: 2, grams: 15 }]

    expect(getFilamentShortages(file({ filament_left }), { 0: 2, 1: 3 })).toEqual([])
    expect(getFilamentShortages(file({ filament_left }), { 0: 2, 1: 2 })).toEqual([
      { toolhead: 2, left: 15, needed: 20 }
    ])
  })

  it("Uses the file's own numbering when there is no map", () => {
    const summary = file({
      plan: { assignments: [], problem: null, applicable: false },
      filament_left: [{ toolhead: 1, grams: 5 }]
    })

    expect(getFilamentShortages(summary, {})).toEqual([{ toolhead: 1, left: 5, needed: 10 }])
  })
})

describe('getNozzleMismatches', () => {
  const nozzles = [
    { toolhead: 2, diameter: 0.4, high_flow: false },
    { toolhead: 3, diameter: 0.6, high_flow: true }
  ]

  it('Finds another diameter on a toolhead in use', () => {
    expect(getNozzleMismatches(file({ nozzles }), { 0: 2, 1: 3 }).map(x => x.toolhead)).toEqual([3])
    expect(getNozzleMismatches(file({ nozzles }), { 0: 2, 1: 2 })).toEqual([])
  })

  it('Finds a slot needing high flow, also when the file says no diameter', () => {
    const tools = [tool(0, { high_flow: true }), tool(1, { high_flow: true })]
    const summary = file({ nozzles, tools, nozzle_diameter: 0 })

    expect(getNozzleMismatches(summary, { 0: 2, 1: 3 })).toEqual([
      { toolhead: 2, diameter: 0.4, high_flow: false, slots_needing_high_flow: [0] }
    ])
  })
})

describe('getProjection', () => {
  it('Adds the measured setup time', () => {
    const setup = { typical: 300, shortest: 200, longest: 500 }

    expect(getProjection(1000, 3600, setup)).toEqual({
      startAt: 1000,
      finish: 4900,
      finishFrom: 4800,
      finishTo: 5100,
      includesSetup: true
    })
  })

  it('Says when no setup time is known', () => {
    expect(getProjection(1000, 3600, null)).toMatchObject({ finish: 4600, includesSetup: false })
  })
})

describe('toDateTimeLocal', () => {
  it('Round-trips through a datetime-local value', () => {
    const epochSeconds = new Date(2027, 0, 3, 6, 5).getTime() / 1000

    expect(toDateTimeLocal(epochSeconds)).toBe('2027-01-03T06:05')
    expect(fromDateTimeLocal('2027-01-03T06:05')).toBe(epochSeconds)
  })

  it('Gives null for an unfinished value', () => {
    expect(fromDateTimeLocal('')).toBeNull()
  })
})

describe('getSchedulerPageUrl', () => {
  it.each([
    ['http://printer.local', 'http://printer.local/print-scheduler/'],
    ['http://printer.local:7125', 'http://printer.local/print-scheduler/'],
    ['https://printer.local:8443', 'https://printer.local:8443/print-scheduler/']
  ])('Expects %s to give %s', (apiUrl, expected) => {
    expect(getSchedulerPageUrl(apiUrl)).toBe(expected)
  })
})
