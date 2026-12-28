import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { ApiError } from '../../core/models/api-error.model';
import { NalvaAgentCard, NalvaApproval, NalvaExecution, NalvaKnowledge, NalvaTask } from '../../core/models/nalva.model';
import { NalvaService } from '../../core/services/nalva.service';

@Component({
  selector: 'app-nalva-sales-agent-command-center',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule],
  templateUrl: './sales-agent-command-center.component.html',
  styleUrls: ['./nalva.shared.scss', './sales-agent-command-center.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaSalesAgentCommandCenterComponent implements OnInit {
  private readonly api = inject(NalvaService);

  readonly agent = signal<NalvaAgentCard | null>(null);
  readonly tasks = signal<NalvaTask[]>([]);
  readonly executions = signal<NalvaExecution[]>([]);
  readonly approvals = signal<NalvaApproval[]>([]);
  readonly knowledge = signal<NalvaKnowledge[]>([]);
  readonly loading = signal(true);
  readonly working = signal(false);
  readonly savingTaskId = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly warning = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly objective = signal('Research potential customers who may need our products or services. Summarize fit, evidence, and recommended next steps.');
  readonly priority = signal(2);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.warning.set(null);
    this.api.marketplace().subscribe({
      next: (agents) => {
        const salesAgent = agents.find((item) => item.key.toLowerCase() === 'sales')
          ?? agents.find((item) => item.key.toLowerCase().includes('sales'));
        if (!salesAgent) {
          this.agent.set(null);
          this.error.set('The Sales Agent is not available in this tenant\'s agent catalog. Check the backend seed/catalog configuration.');
          this.loading.set(false);
          return;
        }
        this.agent.set(salesAgent);
        this.loadWorkspace(salesAgent.key);
      },
      error: (err: ApiError) => {
        this.error.set(this.describeError(err, 'Could not load the tenant agent catalog.'));
        this.loading.set(false);
      },
    });
  }

  private loadWorkspace(agentKey: string): void {
    const failed: string[] = [];
    forkJoin({
      tasks: this.api.tasks(agentKey).pipe(catchError(() => { failed.push('task queue'); return of([] as NalvaTask[]); })),
      executions: this.api.executions(agentKey).pipe(catchError(() => { failed.push('execution history'); return of([] as NalvaExecution[]); })),
      approvals: this.api.approvals().pipe(catchError(() => { failed.push('approvals'); return of([] as NalvaApproval[]); })),
      knowledge: this.api.knowledge(agentKey).pipe(catchError(() => { failed.push('knowledge'); return of([] as NalvaKnowledge[]); })),
    }).subscribe({
      next: (data) => {
        this.tasks.set(data.tasks);
        this.executions.set(data.executions);
        this.approvals.set(data.approvals.filter((item) =>
          item.agentKey.toLowerCase() === agentKey.toLowerCase()
          && item.status.toLowerCase() === 'pending'));
        this.knowledge.set(data.knowledge);
        this.warning.set(failed.length ? `Some workspace data could not be loaded: ${failed.join(', ')}.` : null);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load Sales Agent workspace data.');
        this.loading.set(false);
      },
    });
  }

  get isActive(): boolean { return this.agent()?.status.toLowerCase() === 'active'; }

  count(status: string): number {
    return this.tasks().filter((task) => task.status.toLowerCase() === status.toLowerCase()).length;
  }

  toggleAgent(): void {
    const current = this.agent();
    if (!current || this.working()) return;
    this.working.set(true);
    this.error.set(null);
    this.notice.set(null);
    const request = this.isActive ? this.api.deactivate(current.key) : this.api.activate(current.key);
    request.subscribe({
      next: (updated) => {
        this.agent.set({ ...current, ...updated });
        this.notice.set(this.isActive ? 'Sales Agent activated.' : 'Sales Agent deactivated.');
        this.working.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(this.describeError(err, 'Could not update the Sales Agent status.'));
        this.working.set(false);
      },
    });
  }

  enqueue(): void {
    const current = this.agent();
    const text = this.objective().trim();
    if (!current || !text || !this.isActive || this.working()) return;
    this.working.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.enqueue(current.key, text, { priority: this.priority() }).subscribe({
      next: (task) => {
        this.tasks.update((rows) => [task, ...rows]);
        this.objective.set('');
        this.notice.set(`Task ${task.id} queued for the Sales Agent. Current status: ${task.status}.`);
        this.working.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(this.describeError(err, 'The Sales Agent task could not be queued.'));
        this.working.set(false);
      },
    });
  }

  act(task: NalvaTask, action: 'cancel' | 'pause' | 'resume' | 'retry'): void {
    if (this.savingTaskId()) return;
    this.savingTaskId.set(task.id);
    this.error.set(null);
    this.notice.set(null);
    const request =
      action === 'cancel' ? this.api.cancelTask(task.id) :
      action === 'pause' ? this.api.pauseTask(task.id) :
      action === 'resume' ? this.api.resumeTask(task.id) :
      this.api.retryTask(task.id);
    request.subscribe({
      next: (updated) => {
        this.tasks.update((rows) => rows.map((row) => row.id === updated.id ? updated : row));
        this.notice.set(`Task ${action} completed. Current status: ${updated.status}.`);
        this.savingTaskId.set(null);
      },
      error: (err: ApiError) => {
        this.error.set(this.describeError(err, `Could not ${action} this task.`));
        this.savingTaskId.set(null);
      },
    });
  }

  private describeError(err: ApiError, fallback: string): string {
    if (err.status === 403) return 'Your account does not have permission to manage this Sales Agent.';
    if (err.status === 404) return 'The requested Sales Agent resource is not available on the running backend. Update/restart the backend and verify its API version.';
    return err.detail || err.title || fallback;
  }
}
