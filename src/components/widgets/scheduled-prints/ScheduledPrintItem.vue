<template>
  <v-list-item two-line>
    <v-list-item-icon class="scheduled-print-item__icon align-self-center justify-center me-4">
      <v-icon
        v-if="job.hold_reason"
        color="warning"
      >
        $warning
      </v-icon>
      <img
        v-else-if="thumbnailUrl"
        class="scheduled-print-item__thumbnail"
        :src="thumbnailUrl"
        alt=""
      />
      <v-icon
        v-else
        color="grey"
      >
        $file
      </v-icon>
    </v-list-item-icon>

    <v-list-item-content>
      <v-list-item-title :title="job.filename">{{ job.filename }}</v-list-item-title>

      <template v-if="settled">
        <div class="text-caption secondary--text">{{ outcome }}</div>
      </template>

      <template v-else>
        <div class="text-body-2 primary--text">{{ formatMoment(job.start_at) }}</div>
        <div class="text-caption secondary--text">{{ facts }}</div>
        <div
          v-for="warning in warnings"
          :key="warning"
          class="text-caption warning--text"
        >
          {{ warning }}
        </div>
      </template>
    </v-list-item-content>

    <v-list-item-action
      v-if="job.state === 'scheduled'"
      class="flex-row align-self-center my-0"
    >
      <app-btn
        icon
        :title="$t('app.general.btn.edit')"
        @click="$emit('edit', job)"
      >
        <v-icon dense>$pencil</v-icon>
      </app-btn>
      <app-btn
        icon
        :title="$t('app.general.btn.cancel')"
        @click="$emit('cancel', job)"
      >
        <v-icon dense>$delete</v-icon>
      </app-btn>
    </v-list-item-action>
  </v-list-item>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import FilesMixin from '@/mixins/files'
import ScheduledPrintsMixin from '@/mixins/scheduledPrints'
import type { ScheduledPrintWithAppFile } from '@/store/scheduledPrints/types'
import getFilePaths from '@/util/get-file-paths'

const HOLD_MESSAGES: Record<Moonraker.ScheduledPrints.HoldReason, string> = {
  'bed-not-confirmed': 'app.scheduled_prints.msg.hold_bed',
  'long-silence': 'app.scheduled_prints.msg.hold_silence',
  'map-not-confirmed': 'app.scheduled_prints.msg.hold_map',
  'toolheads-changed': 'app.scheduled_prints.msg.hold_toolheads'
}

@Component({})
export default class ScheduledPrintItem extends Mixins(FilesMixin, ScheduledPrintsMixin) {
  @Prop({ type: Object, required: true })
  readonly job!: ScheduledPrintWithAppFile

  get settled(): boolean {
    return this.job.state === 'started' || this.job.state === 'cancelled'
  }

  get thumbnailUrl(): string {
    const { file, filename } = this.job

    return file
      ? this.getThumbUrl(file, 'gcodes', getFilePaths(filename).path, true, file.modified)
      : ''
  }

  get facts(): string {
    const { job } = this

    const finish =
      job.projected_finish == null
        ? null
        : this.describeFinish({
            startAt: job.start_at,
            finish: job.projected_finish,
            finishFrom: job.projected_finish_from ?? job.projected_finish,
            finishTo: job.projected_finish_to ?? job.projected_finish,
            includesSetup: job.setup != null
          })

    const nozzle =
      job.nozzle_diameter > 0
        ? this.describeNozzle(job.nozzle_diameter, job.high_flow_slots.length > 0)
        : null

    return [finish, nozzle].filter(Boolean).join(' · ')
  }

  get warnings(): string[] {
    const { job } = this

    return [
      ...(job.hold_reason ? [this.$tc(HOLD_MESSAGES[job.hold_reason])] : []),
      ...job.filament_short.map(this.describeShortage),
      ...job.nozzle_mismatches.map(this.describeNozzleMismatch),
      ...(job.overlaps_with ? [this.$tc('app.scheduled_prints.msg.overlap')] : [])
    ]
  }

  get outcome(): string {
    const { job } = this

    // The scheduler words the reason itself
    if (job.state === 'cancelled') {
      return this.$tc('app.scheduled_prints.msg.did_not_run', 1, { reason: job.detail })
    }

    const started = this.formatMoment(job.decided_at ?? job.start_at)

    return job.printer_says
      ? this.$tc('app.scheduled_prints.msg.printer_says', 1, { started, status: job.printer_says })
      : this.$tc('app.scheduled_prints.msg.started', 1, { started })
  }
}
</script>

<style lang="scss" scoped>
.scheduled-print-item__icon {
  width: 48px;
}

.scheduled-print-item__thumbnail {
  width: 48px;
  height: 48px;
  object-fit: contain;
}
</style>
