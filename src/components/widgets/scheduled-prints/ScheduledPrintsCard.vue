<template>
  <collapsable-card
    :title="$t('app.scheduled_prints.title.scheduled_prints')"
    icon="$clock"
    draggable
    layout-path="dashboard.scheduled-prints-card"
  >
    <template #menu>
      <app-btn
        v-if="connected"
        icon
        :title="$t('app.scheduled_prints.btn.schedule')"
        @click="handleAdd"
      >
        <v-icon dense>$plus</v-icon>
      </app-btn>
      <app-btn
        icon
        :href="pageUrl"
        target="_blank"
        rel="noopener noreferrer"
        :title="$t('app.scheduled_prints.btn.open_page')"
      >
        <v-icon dense>$open</v-icon>
      </app-btn>
    </template>

    <v-card-text
      v-if="connected === false"
      class="secondary--text"
    >
      {{ $t('app.scheduled_prints.msg.disconnected') }}
    </v-card-text>

    <template v-else-if="connected">
      <v-card-text
        v-if="pendingJobs.length === 0"
        class="secondary--text"
      >
        {{ $t('app.scheduled_prints.msg.no_jobs') }}
      </v-card-text>

      <div class="scheduled-prints-list">
        <scheduled-print-item
          v-for="job in pendingJobs"
          :key="job.job_id"
          :job="job"
          @edit="handleEdit"
          @cancel="handleCancel"
        />
      </div>

      <template v-if="settledJobs.length > 0">
        <v-divider />

        <v-expansion-panels
          accordion
          flat
          tile
        >
          <v-expansion-panel>
            <v-expansion-panel-header class="px-4">
              {{ $t('app.scheduled_prints.label.settled') }} ({{ settledJobs.length }})
            </v-expansion-panel-header>
            <v-expansion-panel-content>
              <div class="scheduled-prints-list">
                <scheduled-print-item
                  v-for="job in settledJobs"
                  :key="job.job_id"
                  :job="job"
                />
              </div>
            </v-expansion-panel-content>
          </v-expansion-panel>
        </v-expansion-panels>
      </template>
    </template>

    <schedule-print-dialog
      v-if="dialogState.open"
      v-model="dialogState.open"
      :job="dialogState.job"
    />
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Vue } from 'vue-property-decorator'
import { SocketActions } from '@/api/socketActions'
import { EventBus } from '@/eventBus'
import type { ScheduledPrintWithAppFile } from '@/store/scheduledPrints/types'
import { getSchedulerPageUrl } from '@/util/scheduled-prints'
import ScheduledPrintItem from './ScheduledPrintItem.vue'
import SchedulePrintDialog from './SchedulePrintDialog.vue'

@Component({
  components: {
    ScheduledPrintItem,
    SchedulePrintDialog
  }
})
export default class ScheduledPrintsCard extends Vue {
  dialogState: { open: boolean; job: ScheduledPrintWithAppFile | null } = {
    open: false,
    job: null
  }

  get connected(): boolean | null {
    return this.$typedState.scheduledPrints.connected
  }

  get pendingJobs(): ScheduledPrintWithAppFile[] {
    return this.$typedGetters['scheduledPrints/getPendingJobs']
  }

  get settledJobs(): ScheduledPrintWithAppFile[] {
    return this.$typedGetters['scheduledPrints/getSettledJobs']
  }

  get pageUrl(): string {
    return getSchedulerPageUrl(this.$typedState.config.apiUrl)
  }

  handleAdd() {
    this.dialogState = { open: true, job: null }
  }

  handleEdit(job: ScheduledPrintWithAppFile) {
    this.dialogState = { open: true, job }
  }

  async handleCancel(job: ScheduledPrintWithAppFile) {
    const result = await this.$confirm(
      this.$tc('app.scheduled_prints.msg.confirm_cancel', 1, { filename: job.filename })
    )

    if (result) {
      const { refused } = await SocketActions.serverScheduledPrintsCancel(job.job_id)

      if (refused) {
        EventBus.$emit(refused.message, { type: 'error' })
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.scheduled-prints-list {
  max-height: 400px;
  overflow-y: auto;
}

:deep(.v-expansion-panel-content__wrap) {
  padding: 0;
}
</style>
