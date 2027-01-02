<template>
  <app-dialog
    v-model="open"
    :title="job ? $tc('app.scheduled_prints.title.edit') : $tc('app.scheduled_prints.btn.schedule')"
    :save-button-text="job ? undefined : $tc('app.scheduled_prints.btn.schedule')"
    :save-button-disabled="!canSave"
    :save-button-loading="saving"
    :loading="loadingFile"
    max-width="560"
    @save="handleSave"
  >
    <v-card-text class="pt-4">
      <v-alert
        v-if="problem"
        type="error"
        dense
        text
      >
        {{ problem }}
      </v-alert>

      <v-autocomplete
        :value="selectedFilename"
        outlined
        dense
        :items="filenames"
        :label="$t('app.scheduled_prints.label.file')"
        :rules="[$rules.required]"
        :disabled="job != null || filename != null"
        :hint="fileFacts"
        persistent-hint
        @change="handleFileChange"
      />

      <v-text-field
        v-model="startAt"
        class="mt-3 schedule-print-dialog__start-at"
        type="datetime-local"
        outlined
        dense
        :label="$t('app.scheduled_prints.label.start_at')"
        :rules="[$rules.required]"
        :hint="finish"
        persistent-hint
      />

      <template v-if="file && mapApplicable">
        <v-select
          v-for="tool in file.tools"
          :key="tool.slot"
          class="mt-3"
          :value="toolheadMap[tool.slot]"
          :items="toolheadItems"
          :label="
            $t('app.scheduled_prints.label.toolhead_for_slot', {
              slot: tool.slot,
              material: tool.filament_type
            })
          "
          :rules="[$rules.required]"
          outlined
          dense
          hide-details="auto"
          @change="handleToolheadChange(tool.slot, $event)"
        >
          <template #prepend-inner>
            <v-icon :color="toColor(tool.colour)">$filament</v-icon>
          </template>
          <template #item="{ item }">
            <v-icon
              left
              :color="item.color"
            >
              $filament
            </v-icon>
            {{ item.text }}
          </template>
        </v-select>

        <div
          v-if="!chosenMap && !problem"
          class="mt-1 text-caption secondary--text"
        >
          {{ $t('app.scheduled_prints.msg.toolheads_planned') }}
        </div>

        <v-checkbox
          v-for="tool in materialMismatches"
          :key="`material:${tool.slot}`"
          class="mt-0"
          color="warning"
          :input-value="acceptedSlots.includes(tool.slot)"
          :label="describeMaterialMismatch(tool)"
          hide-details
          @change="handleAcceptedChange(tool.slot, $event)"
        />
      </template>

      <template v-if="supportsPreferences">
        <v-switch
          v-model="levelBed"
          class="mt-3"
          :label="$t('app.scheduled_prints.label.level_bed')"
          hide-details
        />
        <v-switch
          v-model="recordTimelapse"
          class="mt-3"
          :label="$t('app.scheduled_prints.label.record_timelapse')"
          hide-details
        />
      </template>

      <v-checkbox
        v-model="bedWillBeClear"
        :label="$t('app.scheduled_prints.label.bed_will_be_clear')"
        :hint="$tc('app.scheduled_prints.msg.bed_hint')"
        persistent-hint
      />

      <div
        v-for="warning in warnings"
        :key="warning"
        class="mt-2 warning--text"
      >
        {{ warning }}
      </div>
    </v-card-text>
  </app-dialog>
</template>

<script lang="ts">
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import { SocketActions } from '@/api/socketActions'
import { EventBus } from '@/eventBus'
import ScheduledPrintsMixin from '@/mixins/scheduledPrints'
import { isMoonrakerError } from '@/util/is-moonraker-error'
import {
  fromDateTimeLocal,
  getFilamentShortages,
  getMaterialMismatches,
  getNozzleMismatches,
  getPlannedMap,
  getProjection,
  isMapApplicable,
  toDateTimeLocal,
  type PrintProjection,
  type ToolheadMap
} from '@/util/scheduled-prints'

@Component({})
export default class SchedulePrintDialog extends Mixins(ScheduledPrintsMixin) {
  @VModel({ type: Boolean })
  open?: boolean

  @Prop({ type: Object })
  readonly job?: Moonraker.ScheduledPrints.ListedJob | null

  /** Schedules this file, without offering the others */
  @Prop({ type: String })
  readonly filename?: string

  filenames: string[] = []
  selectedFilename: string | null = null
  startAt = ''
  levelBed = true
  recordTimelapse = true
  bedWillBeClear = false
  /** Null while the scheduler's own pick stands */
  chosenMap: ToolheadMap | null = null
  acceptedSlots: number[] = []

  file: Moonraker.ScheduledPrints.FileResponse | null = null
  supportsPreferences = false
  loadingFile = false
  saving = false
  error = ''

  created() {
    const { job } = this

    if (job) {
      this.startAt = toDateTimeLocal(job.start_at)
      this.levelBed = job.level_bed !== false
      this.recordTimelapse = job.record_timelapse !== false
      this.chosenMap = job.toolheads_chosen && Object.fromEntries(job.toolheads_chosen)
    }

    const filename = job?.filename ?? this.filename

    if (filename) {
      this.filenames = [filename]
      this.selectedFilename = filename
      this.loadFile(filename)
    } else {
      this.loadFilenames()
    }

    this.loadPrinter()
  }

  get mapApplicable(): boolean {
    return this.file != null && isMapApplicable(this.file)
  }

  get toolheadMap(): ToolheadMap {
    return this.chosenMap ?? (this.file ? getPlannedMap(this.file) : {})
  }

  get toolheadItems() {
    return (this.file?.loaded ?? []).map(loaded => ({
      value: loaded.index,
      text: loaded.present
        ? this.$tc('app.scheduled_prints.label.toolhead', 1, {
            index: loaded.index,
            material: loaded.filament_type
          })
        : this.$tc('app.scheduled_prints.label.toolhead_empty', 1, { index: loaded.index }),
      color: this.toColor(loaded.colour),
      disabled: !loaded.present
    }))
  }

  get materialMismatches(): Moonraker.ScheduledPrints.FileTool[] {
    return this.file && this.mapApplicable && this.chosenMap
      ? getMaterialMismatches(this.file, this.chosenMap)
      : []
  }

  get startAtEpoch(): number | null {
    return fromDateTimeLocal(this.startAt)
  }

  get setup(): Moonraker.ScheduledPrints.SetupTime | null {
    const { setup } = this.$typedState.scheduledPrints

    if (!setup) return null

    const chosen = this.levelBed ? setup.levelled : setup.unlevelled

    return (this.supportsPreferences ? chosen : null) ?? setup.overall
  }

  get projection(): PrintProjection | null {
    return this.startAtEpoch != null && this.file && this.file.estimated_seconds > 0
      ? getProjection(this.startAtEpoch, this.file.estimated_seconds, this.setup)
      : null
  }

  get finish(): string | undefined {
    return this.projection ? this.describeFinish(this.projection) : undefined
  }

  get fileFacts(): string | undefined {
    const { file } = this

    if (!file) return undefined

    return [
      file.estimated_seconds > 0 ? this.$filters.formatCounterSeconds(file.estimated_seconds) : '',
      file.nozzle_diameter > 0
        ? this.describeNozzle(
            file.nozzle_diameter,
            file.tools.some(tool => tool.high_flow)
          )
        : ''
    ]
      .filter(Boolean)
      .join(' · ')
  }

  /** Why the scheduler cannot pick the toolheads, in its own words. Choosing them answers it. */
  get problem(): string {
    return this.error || (this.chosenMap ? '' : (this.file?.plan.problem ?? ''))
  }

  get warnings(): string[] {
    return this.file
      ? [
          ...getFilamentShortages(this.file, this.toolheadMap).map(this.describeShortage),
          ...getNozzleMismatches(this.file, this.toolheadMap).map(this.describeNozzleMismatch)
        ]
      : []
  }

  get canSave(): boolean {
    return (
      this.file != null &&
      this.startAtEpoch != null &&
      this.bedWillBeClear &&
      (this.chosenMap != null || !this.file.plan.problem) &&
      this.materialMismatches.every(tool => this.acceptedSlots.includes(tool.slot))
    )
  }

  // What was chosen and accepted was about the file before
  handleFileChange(filename: string) {
    this.selectedFilename = filename
    this.chosenMap = null
    this.acceptedSlots = []
    this.bedWillBeClear = false
    this.file = null
    this.loadFile(filename)
  }

  async loadFilenames() {
    try {
      const files = await SocketActions.serverFilesList('gcodes')

      this.filenames = [...files].sort((a, b) => b.modified - a.modified).map(file => file.path)
    } catch (error) {
      this.showError(error)
    }
  }

  async loadPrinter() {
    try {
      const printer = await SocketActions.serverScheduledPrintsPrinter()

      this.supportsPreferences = printer.supports_print_preferences
    } catch (error) {
      this.showError(error)
    }
  }

  async loadFile(filename: string) {
    this.loadingFile = true
    this.error = ''

    try {
      const file = await SocketActions.serverScheduledPrintsFile(filename, { suppressError: true })

      if (this.selectedFilename === filename) {
        this.file = file
      }
    } catch (error) {
      if (this.selectedFilename === filename) {
        this.showError(error)
      }
    } finally {
      if (this.selectedFilename === filename) {
        this.loadingFile = false
      }
    }
  }

  showError(error: unknown) {
    this.error = isMoonrakerError(error)
      ? error.message
      : this.$tc('app.scheduled_prints.msg.disconnected')
  }

  toColor(colour: string): string | undefined {
    return colour ? `#${colour.replace('#', '').slice(0, 6)}` : undefined
  }

  // A material was accepted for the toolhead on screen, not for the one replacing it
  handleToolheadChange(slot: number, toolhead: number) {
    this.chosenMap = { ...this.toolheadMap, [slot]: toolhead }
    this.acceptedSlots = this.acceptedSlots.filter(accepted => accepted !== slot)
  }

  handleAcceptedChange(slot: number, accepted: boolean) {
    this.acceptedSlots = this.acceptedSlots.filter(x => x !== slot).concat(accepted ? slot : [])
  }

  describeMaterialMismatch(tool: Moonraker.ScheduledPrints.FileTool): string {
    const toolhead = this.toolheadMap[tool.slot]

    return this.$tc('app.scheduled_prints.msg.accept_material', 1, {
      slot: tool.slot,
      wanted: tool.filament_type,
      toolhead,
      loaded: this.file?.loaded.find(({ index }) => index === toolhead)?.filament_type
    })
  }

  async handleSave() {
    if (!this.canSave || this.startAtEpoch == null || this.selectedFilename == null) return

    const request: Moonraker.ScheduledPrints.JobRequest = {
      filename: this.selectedFilename,
      start_at: this.startAtEpoch,
      typed_time: this.startAt,
      timezone_name: Intl.DateTimeFormat().resolvedOptions().timeZone,
      bed_acknowledged: this.bedWillBeClear,
      level_bed: this.supportsPreferences ? this.levelBed : null,
      record_timelapse: this.supportsPreferences ? this.recordTimelapse : null,
      toolheads_chosen: this.chosenMap
        ? Object.entries(this.chosenMap).flatMap(([slot, toolhead]) =>
            toolhead == null ? [] : [[+slot, toolhead]]
          )
        : null,
      materials_acknowledged: this.acceptedSlots
    }

    this.saving = true
    this.error = ''

    try {
      const { refused } = this.job
        ? await SocketActions.serverScheduledPrintsUpdate(this.job.job_id, request, {
            suppressError: true
          })
        : await SocketActions.serverScheduledPrintsAdd(request, { suppressError: true })

      if (refused) {
        this.error = refused.message
      } else {
        EventBus.$emit(
          this.$tc('app.scheduled_prints.msg.scheduled', 1, {
            filename: request.filename,
            start: this.formatMoment(request.start_at)
          }),
          { type: 'success' }
        )
        this.open = false
      }
    } catch (error) {
      this.showError(error)
    } finally {
      this.saving = false
    }
  }
}
</script>

<style lang="scss" scoped>
// The browser draws the calendar button, in black unless told
.theme--dark.schedule-print-dialog__start-at {
  color-scheme: dark;
}
</style>
