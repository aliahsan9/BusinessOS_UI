import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of, OperatorFunction } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { NalvaService } from '../../core/services/nalva.service';
import {
  NalvaAgentCard,
  NalvaApproval,
  NalvaExecution,
  NalvaTask,
  NalvaWorkflow,
  NalvaWorkflowRun,
} from '../../core/models/nalva.model';
import { ApiError } from '../../core/models/api-error.model';
import { ROUTES } from '../../core/constants/route.constants';

type AutomationTab = 'overview' | 'workflows' | 'runs' | 'tasks' | 'approvals' | 'agents';

@Component({
  selector: 'app-nalva-automation',
  standalone: true,
  imports: [DatePipe, RouterLink],
  templateUrl: './automation.component.html',
  styleUrls: ['./automation.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaAutomationComponent implements OnInit {
  private readonly api = inject(NalvaService);
  readonly routes = ROUTES;

  readonly tab = signal<AutomationTab>('overview');
  readonly workflows = signal<NalvaWorkflow[]>([]);
  readonly runs = signal<NalvaWorkflowRun[]>([]);
  readonly tasks = signal<NalvaTask[]>([]);
  readonly approvals = signal<NalvaApproval[]>([]);
  readonly executions = signal<NalvaExecution[]>([]);
  readonly agents = signal<NalvaAgentCard[]>([]);

  readonly loading = signal(true);
  readonly refreshing = signal(false);
  readonly savingId = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly partialErrors = signal<string[]>([]);
  readonly notice = signal<string | null>(null);

  readonly activeWorkflows = computed(() => this.workflows().filter(x => x.isActive).length);
  readonly scheduledWorkflows = computed(() => this.workflows().filter(x => /schedule|interval/i.test(x.triggerKind)).length);
  readonly eventWorkflows = computed(() => this.workflows().filter(x => /event/i.test(x.triggerKind)).length);
  readonly runningExecutions = computed(() => this.executions().filter(x => this.isStatus(x.status, 'running')).length);
  readonly pendingApprovals = computed(() => this.approvals().filter(x => this.isStatus(x.status, 'pending')).length);
  readonly failedItems = computed(() => [
    ...this.runs().filter(x => this.isStatus(x.status, 'failed')).map(x => ({
      id: x.id, title: x.workflowName, kind: 'Workflow run', status: x.status, at: x.startedAt, detail: x.error || x.summary || 'Workflow failed.',
    })),
    ...this.tasks().filter(x => ['failed', 'deadletter', 'blocked'].includes(x.status.toLowerCase())).map(x => ({
      id: x.id, title: x.objective, kind: 'Agent task', status: x.status, at: x.createdAt, detail: x.lastError || 'Task did not complete.',
    })),
    ...this.executions().filter(x => this.isStatus(x.status, 'failed')).map(x => ({
      id: x.id, title: x.agentKey, kind: 'Agent execution', status: x.status, at: x.startedAt, detail: x.error || x.summary || 'Execution failed.',
    })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 12));

  readonly agentActivity = computed(() => this.agents().map(agent => {
    const executions = this.executions().filter(x => x.agentKey === agent.key);
    const approvals = this.approvals().filter(x => x.agentKey === agent.key);
    return {
      ...agent,
      recentExecutions: executions.length,
      failures: executions.filter(x => this.isStatus(x.status, 'failed')).length,
      pendingApprovals: approvals.filter(x => this.isStatus(x.status, 'pending')).length,
    };
  }));

  ngOnInit(): void {
    this.load();
  }

  setTab(tab: AutomationTab): void {
    this.tab.set(tab);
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
      workflows: this.api.workflows().pipe(recover('Workflows', [] as NalvaWorkflow[])),
      runs: this.api.workflowRuns().pipe(recover('Workflow history', [] as NalvaWorkflowRun[])),
      tasks: this.api.tasks().pipe(recover('Agent tasks', [] as NalvaTask[])),
      approvals: this.api.approvals('Pending').pipe(recover('Approvals', [] as NalvaApproval[])),
      executions: this.api.executions().pipe(recover('Execution history', [] as NalvaExecution[])),
      agents: this.api.myAgents().pipe(recover('Agents', [] as NalvaAgentCard[])),
    }).subscribe({
      next: data => {
        this.workflows.set(data.workflows);
        this.runs.set(data.runs);
        this.tasks.set(data.tasks);
        this.approvals.set(data.approvals);
        this.executions.set(data.executions);
        this.agents.set(data.agents);
        this.partialErrors.set(failures);
        this.loading.set(false);
        this.refreshing.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || 'Automation data could not be loaded.');
        this.loading.set(false);
        this.refreshing.set(false);
      },
    });
  }

  setWorkflowActive(row: NalvaWorkflow, active: boolean): void {
    if (this.savingId()) return;
    this.savingId.set(row.id);
    this.api.setWorkflowActive(row.id, active).subscribe({
      next: updated => {
        this.workflows.update(rows => rows.map(item => item.id === updated.id ? updated : item));
        this.notice.set(`Workflow "${updated.name}" ${active ? 'activated' : 'paused'}.`);
        this.savingId.set(null);
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || 'Workflow status could not be changed.');
        this.savingId.set(null);
      },
    });
  }

  runWorkflow(row: NalvaWorkflow, dryRun = false): void {
    if (this.savingId()) return;
    this.savingId.set(row.id);
    const request = dryRun ? this.api.testWorkflow(row.id) : this.api.runWorkflow(row.id);
    request.subscribe({
      next: run => {
        this.runs.update(rows => [run, ...rows.filter(item => item.id !== run.id)]);
        this.notice.set(dryRun ? 'Workflow test was accepted.' : 'Workflow run was accepted.');
        this.savingId.set(null);
        this.load();
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || 'Workflow could not be started.');
        this.savingId.set(null);
      },
    });
  }

  taskAction(row: NalvaTask, action: 'pause' | 'resume' | 'retry' | 'cancel'): void {
    if (this.savingId()) return;
    this.savingId.set(row.id);
    const request = action === 'pause' ? this.api.pauseTask(row.id)
      : action === 'resume' ? this.api.resumeTask(row.id)
      : action === 'retry' ? this.api.retryTask(row.id)
      : this.api.cancelTask(row.id);
    request.subscribe({
      next: updated => {
        this.tasks.update(rows => rows.map(item => item.id === updated.id ? updated : item));
        this.notice.set(`Task "${updated.objective}" updated: ${updated.status}.`);
        this.savingId.set(null);
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || `Task could not be ${action}d.`);
        this.savingId.set(null);
      },
    });
  }

  isStatus(value: string, expected: string): boolean {
    return value?.toLowerCase() === expected.toLowerCase();
  }

  statusTone(value: string): string {
    const status = value?.toLowerCase() || '';
    if (['completed', 'succeeded', 'active', 'approved'].includes(status)) return 'success';
    if (['failed', 'deadletter', 'blocked', 'rejected'].includes(status)) return 'danger';
    if (['running', 'pending', 'queued', 'awaitingapproval'].includes(status)) return 'warning';
    return 'neutral';
  }

  completedToday(): number {
    return this.runs().filter(x => this.isToday(x.completedAt || x.startedAt) && ['completed', 'succeeded'].includes(x.status.toLowerCase())).length
      + this.executions().filter(x => this.isToday(x.completedAt || x.startedAt) && ['completed', 'succeeded'].includes(x.status.toLowerCase())).length;
  }

  failedToday(): number {
    return this.runs().filter(x => this.isToday(x.startedAt) && this.isStatus(x.status, 'failed')).length
      + this.executions().filter(x => this.isToday(x.startedAt) && this.isStatus(x.status, 'failed')).length;
  }

  private isToday(value?: string): boolean {
    if (!value) return false;
    const date = new Date(value);
    const now = new Date();
    return date.getFullYear() === now.getFullYear()
      && date.getMonth() === now.getMonth()
      && date.getDate() === now.getDate();
  }
}
