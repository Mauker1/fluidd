import Vue from 'vue'
import { Component } from 'vue-property-decorator'
import type { PrintProjection } from '@/util/scheduled-prints'

/** How a scheduled print is described, on the card and in the dialog alike */
@Component
export default class ScheduledPrintsMixin extends Vue {
  formatMoment(epochSeconds: number): string {
    return this.$filters.formatDateTime(epochSeconds * 1000)
  }

  /** The day is only worth saying when the print runs into another one */
  formatFinish(epochSeconds: number, startAt: number): string {
    const isSameDay =
      new Date(epochSeconds * 1000).toDateString() === new Date(startAt * 1000).toDateString()

    return isSameDay
      ? this.$filters.formatTime(epochSeconds * 1000)
      : this.formatMoment(epochSeconds)
  }

  describeFinish(projection: PrintProjection): string {
    const finish = this.formatFinish(projection.finish, projection.startAt)

    if (!projection.includesSetup) {
      return this.$tc('app.scheduled_prints.msg.finish_without_setup', 1, { finish })
    }

    const from = this.formatFinish(projection.finishFrom, projection.startAt)
    const to = this.formatFinish(projection.finishTo, projection.startAt)

    return from === to
      ? this.$tc('app.scheduled_prints.msg.finish', 1, { finish })
      : this.$tc('app.scheduled_prints.msg.finish_range', 1, { from, to })
  }

  describeNozzle(diameter: number, highFlow: boolean): string {
    return highFlow
      ? this.$tc('app.scheduled_prints.label.nozzle_high_flow', 1, { diameter })
      : this.$tc('app.scheduled_prints.label.nozzle', 1, { diameter })
  }

  describeNozzleMismatch(mismatch: Moonraker.ScheduledPrints.NozzleMismatch): string {
    return this.$tc('app.scheduled_prints.msg.nozzle_mismatch', 1, {
      toolhead: mismatch.toolhead,
      nozzle: this.describeNozzle(mismatch.diameter, mismatch.high_flow)
    })
  }

  // Left is rounded down and needed up, so the two never read as equal
  describeShortage(shortage: Moonraker.ScheduledPrints.FilamentShortage): string {
    return this.$tc('app.scheduled_prints.msg.filament_short', 1, {
      toolhead: shortage.toolhead,
      left: Math.max(0, Math.floor(shortage.left)),
      needed: Math.ceil(shortage.needed)
    })
  }
}
