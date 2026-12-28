import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NalvaService } from '../../core/services/nalva.service';
import { NalvaWorkflow, NalvaWorkflowRun } from '../../core/models/nalva.model';
import { ApiError } from '../../core/models/api-error.model';
import { ROUTES } from '../../core/constants/route.constants';

@Component({
  selector: 'app-nalva-workflows', standalone: true, imports: [DatePipe, RouterLink],
  templateUrl: './workflows.component.html', styleUrls: ['./workflows.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaWorkflowsComponent implements OnInit {
  private readonly api = inject(NalvaService);
  readonly routes = ROUTES;
  readonly workflows = signal<NalvaWorkflow[]>([]);
  readonly runs = signal<NalvaWorkflowRun[]>([]);
  readonly loading = signal(true);
  readonly runsLoading = signal(true);
  readonly runsError = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly actingId = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly expandedId = signal<string | null>(null);
  readonly activeCount = computed(() => this.workflows().filter(x => x.isActive && !x.isPaused).length);
  readonly pausedCount = computed(() => this.workflows().filter(x => x.isPaused).length);
  readonly inactiveCount = computed(() => this.workflows().filter(x => !x.isActive).length);

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true); this.error.set(null);
    this.api.workflows().subscribe({
      next: rows => { this.workflows.set(rows); this.loading.set(false); },
      error: (err: ApiError) => { this.error.set(this.describeError(err, 'Workflow definitions could not be loaded.')); this.loading.set(false); },
    });
    this.loadRuns();
  }
  loadRuns(): void {
    this.runsLoading.set(true); this.runsError.set(null);
    this.api.workflowRuns().subscribe({
      next: rows => { this.runs.set([...rows].sort((a,b) => new Date(b.startedAt).getTime()-new Date(a.startedAt).getTime()).slice(0,8)); this.runsLoading.set(false); },
      error: (err: ApiError) => { this.runsError.set(this.describeError(err, 'Recent workflow activity is unavailable.')); this.runsLoading.set(false); },
    });
  }
  setActive(workflow: NalvaWorkflow, active: boolean): void {
    if (this.actingId()) return;
    this.actingId.set(workflow.id); this.error.set(null); this.notice.set(null);
    this.api.setWorkflowActive(workflow.id, active).subscribe({
      next: updated => { this.workflows.update(rows => rows.map(row => row.id === updated.id ? updated : row)); this.notice.set(`"${updated.name}" is now ${updated.isActive ? 'active' : 'inactive'}.`); this.actingId.set(null); },
      error: (err: ApiError) => { this.error.set(this.describeError(err, 'Could not change workflow activation.')); this.actingId.set(null); },
    });
  }
  run(workflow: NalvaWorkflow, dryRun: boolean): void {
    if (this.actingId()) return;
    this.actingId.set(workflow.id); this.error.set(null); this.notice.set(null);
    (dryRun ? this.api.testWorkflow(workflow.id) : this.api.runWorkflow(workflow.id)).subscribe({
      next: (run: NalvaWorkflowRun) => { this.notice.set(`${dryRun ? 'Test run' : 'Workflow run'} accepted for "${workflow.name}". Current status: ${run.status}.`); this.actingId.set(null); this.loadRuns(); },
      error: (err: ApiError) => { this.error.set(this.describeError(err, `Could not ${dryRun ? 'test' : 'run'} this workflow.`)); this.actingId.set(null); },
    });
  }
  toggleDetails(id: string): void { this.expandedId.set(this.expandedId() === id ? null : id); }
  workflowName(id: string): string { return this.workflows().find(x => x.id === id)?.name ?? 'Workflow'; }
  triggerDescription(w: NalvaWorkflow): string {
    if (w.triggerKind === 'Scheduled') {
      const cadence = w.recurrenceKind || 'Scheduled';
      if (w.intervalMinutes && cadence === 'Interval') return `Every ${w.intervalMinutes} minutes`;
      return w.localTimeOfDay ? `${cadence} · ${w.localTimeOfDay}` : cadence;
    }
    return w.triggerKind === 'Event' ? (w.triggerEvent || 'Event triggered') : (w.triggerKind || 'Manual');
  }
  private describeError(err: ApiError, fallback: string): string {
    if (err.status === 403) return 'Your account does not have permission to manage Nalva workflows.';
    if (err.status === 404) return 'The requested workflow resource was not found.';
    return err.detail || err.title || fallback;
  }
}
