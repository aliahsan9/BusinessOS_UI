import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, OperatorFunction } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { NalvaService } from '../../core/services/nalva.service';
import { ApiError } from '../../core/models/api-error.model';
import { NalvaAgentCard, NalvaApproval, NalvaExecution, NalvaKnowledge, NalvaTask } from '../../core/models/nalva.model';

@Component({
  selector: 'app-nalva-support-workspace',
  standalone: true,
  imports: [DatePipe, FormsModule],
  templateUrl: './support-workspace.component.html',
  styleUrls: ['./nalva.shared.scss', './support-workspace.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaSupportWorkspaceComponent implements OnInit {
  private readonly api = inject(NalvaService);

  readonly agent = signal<NalvaAgentCard | null>(null);
  readonly tasks = signal<NalvaTask[]>([]);
  readonly executions = signal<NalvaExecution[]>([]);
  readonly approvals = signal<NalvaApproval[]>([]);
  readonly knowledge = signal<NalvaKnowledge[]>([]);
  readonly loading = signal(true);
  readonly refreshing = signal(false);
  readonly working = signal(false);
  readonly workingTaskId = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly partialErrors = signal<string[]>([]);
  readonly objective = signal('');
  readonly priority = signal(2);

  readonly isActive = computed(() => {
    const status = this.agent()?.status?.toLowerCase() ?? '';
    return status === 'active' || status === 'running';
  });
  readonly openTasks = computed(() => this.tasks().filter(task => !['completed', 'cancelled'].includes(task.status.toLowerCase())));
  readonly pendingApprovals = computed(() => this.approvals().filter(item => item.status.toLowerCase() === 'pending'));
  readonly failedTasks = computed(() => this.tasks().filter(task => ['failed', 'deadletter', 'blocked'].includes(task.status.toLowerCase())));
  readonly completedTasks = computed(() => this.tasks().filter(task => ['completed', 'succeeded'].includes(task.status.toLowerCase())));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.refreshing.set(true);
    this.error.set(null);
    this.notice.set(null);
    const failures: string[] = [];
    const recover = <T>(label: string, fallback: T): OperatorFunction<T, T> => catchError(() => {
      failures.push(label);
      return of(fallback);
    });

    forkJoin({
      agents: this.api.myAgents().pipe(recover('Agent catalog', [] as NalvaAgentCard[])),
      tasks: this.api.tasks('support').pipe(recover('Support agent tasks', [] as NalvaTask[])),
      executions: this.api.executions('support').pipe(recover('Support agent executions', [] as NalvaExecution[])),
      approvals: this.api.approvals('Pending').pipe(recover('Pending approvals', [] as NalvaApproval[])),
      knowledge: this.api.knowledge('support').pipe(recover('Support knowledge', [] as NalvaKnowledge[])),
    }).subscribe({
      next: data => {
        this.agent.set(data.agents.find(item => item.key === 'support') ?? null);
        this.tasks.set(data.tasks);
        this.executions.set(data.executions);
        this.approvals.set(data.approvals.filter(item => item.agentKey === 'support'));
        this.knowledge.set(data.knowledge);
        this.partialErrors.set(failures);
        this.loading.set(false);
        this.refreshing.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || 'Support workspace data could not be loaded.');
        this.loading.set(false);
        this.refreshing.set(false);
      },
    });
  }

  activateAgent(): void {
    if (this.working() || this.isActive()) return;
    this.working.set(true);
    this.error.set(null);
    this.api.activate('support').subscribe({
      next: agent => {
        this.agent.set(agent);
        this.notice.set('Customer Support agent activated.');
        this.working.set(false);
        this.load();
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || 'Could not activate the Support agent.');
        this.working.set(false);
      },
    });
  }

  enqueueTask(): void {
    const objective = this.objective().trim();
    if (!objective || this.working() || !this.isActive()) return;
    this.working.set(true);
    this.error.set(null);
    this.api.enqueue('support', objective, { priority: this.priority() }).subscribe({
      next: task => {
        this.tasks.update(rows => [task, ...rows.filter(item => item.id !== task.id)]);
        this.objective.set('');
        this.notice.set('Support task added to the agent queue.');
        this.working.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || 'Could not queue the support task.');
        this.working.set(false);
      },
    });
  }

  taskAction(task: NalvaTask, action: 'pause' | 'resume' | 'retry' | 'cancel'): void {
    if (this.workingTaskId()) return;
    this.workingTaskId.set(task.id);
    const request = action === 'pause' ? this.api.pauseTask(task.id)
      : action === 'resume' ? this.api.resumeTask(task.id)
      : action === 'retry' ? this.api.retryTask(task.id)
      : this.api.cancelTask(task.id);
    request.subscribe({
      next: updated => {
        this.tasks.update(rows => rows.map(item => item.id === updated.id ? updated : item));
        this.notice.set(`Task updated: ${updated.status}.`);
        this.workingTaskId.set(null);
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || `Could not ${action} the task.`);
        this.workingTaskId.set(null);
      },
    });
  }

  statusTone(status: string): string {
    const value = status?.toLowerCase() ?? '';
    if (['active', 'completed', 'succeeded', 'approved'].includes(value)) return 'success';
    if (['failed', 'deadletter', 'blocked', 'rejected'].includes(value)) return 'danger';
    if (['running', 'pending', 'queued', 'awaitingapproval'].includes(value)) return 'warning';
    return 'neutral';
  }
}
