import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { NalvaService } from '../../core/services/nalva.service';
import { NalvaAgentDetail, NalvaExecution, NalvaTask, NalvaWorkflow } from '../../core/models/nalva.model';
import { ApiError } from '../../core/models/api-error.model';
import { ROUTES } from '../../core/constants/route.constants';

const AGENT_WORKSPACES: Record<string, { label: string; route: string }> = {
  procurement: { label: 'Open Inventory & Procurement workspace', route: ROUTES.nalva.procurement },
  inventory: { label: 'Open Inventory & Procurement workspace', route: ROUTES.nalva.procurement },
  finance: { label: 'Open Finance Agent workspace', route: ROUTES.nalva.finance },
  support: { label: 'Open Customer Support workspace', route: ROUTES.nalva.support },
  sales: { label: 'Open Sales Agent command center', route: ROUTES.nalva.salesAgent },
  marketing: { label: 'Open Marketing workspace', route: ROUTES.nalva.marketing.overview },
};

@Component({
  selector: 'app-nalva-agent-detail',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink],
  templateUrl: './agent-detail.component.html',
  styleUrls: ['./nalva.shared.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaAgentDetailComponent implements OnInit {
  private readonly api = inject(NalvaService);
  private readonly route = inject(ActivatedRoute);
  readonly routes = ROUTES;

  readonly agent = signal<NalvaAgentDetail | null>(null);
  readonly history = signal<NalvaExecution[]>([]);
  readonly tasks = signal<NalvaTask[]>([]);
  readonly schedules = signal<NalvaWorkflow[]>([]);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly agentKey = signal('');
  assignObjective = '';
  autonomyLevel = 3;

  readonly workspaceLink = computed(() => AGENT_WORKSPACES[this.agentKey()] ?? null);
  readonly isActive = computed(() => (this.agent()?.status ?? '').toLowerCase() === 'active');
  readonly assignedTasks = computed(() =>
    this.tasks().filter(t => ['Assigned', 'Queued', 'Pending'].includes(t.status)));
  readonly runningTasks = computed(() => this.tasks().filter(t => t.status === 'Running'));
  readonly awaitingTasks = computed(() => this.tasks().filter(t => t.status === 'AwaitingApproval'));
  readonly completedTasks = computed(() => this.tasks().filter(t => t.status === 'Completed'));
  readonly failedTasks = computed(() =>
    this.tasks().filter(t => ['Failed', 'DeadLetter', 'Cancelled'].includes(t.status)));

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    const key = this.route.snapshot.paramMap.get('key') ?? '';
    this.agentKey.set(key);
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      agent: this.api.agent(key),
      history: this.api.executions(key),
      tasks: this.api.tasks(key),
      workflows: this.api.workflows(),
    }).subscribe({
      next: ({ agent, history, tasks, workflows }) => {
        this.agent.set(agent);
        this.history.set(history);
        this.tasks.set(tasks);
        this.autonomyLevel = agent.autonomyLevel;
        this.schedules.set(workflows.filter(w =>
          (agent.workflows ?? []).includes(w.key) || w.steps?.some(s => s.agentKey === key)));
        this.loading.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(err.status === 404
          ? 'This Navla agent was not found for the current company.'
          : err.detail || err.title || 'The agent could not be loaded.');
        this.loading.set(false);
      },
    });
  }

  activate(): void {
    this.mutate(() => this.api.activate(this.agentKey()), 'Employee activated.');
  }

  deactivate(): void {
    this.mutate(() => this.api.deactivate(this.agentKey()), 'Employee deactivated. Assigned tasks were cancelled.');
  }

  saveConfig(): void {
    this.mutate(
      () => this.api.configure(this.agentKey(), { autonomyLevel: this.autonomyLevel }),
      'Configuration saved.');
  }

  assignTask(): void {
    const objective = this.assignObjective.trim();
    if (!objective || this.busy()) return;
    this.busy.set(true);
    this.api.enqueue(this.agentKey(), objective).subscribe({
      next: () => {
        this.assignObjective = '';
        this.notice.set('Task assigned.');
        this.busy.set(false);
        this.reload();
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || 'Could not assign task.');
        this.busy.set(false);
      },
    });
  }

  private mutate(call: () => ReturnType<NalvaService['activate']>, ok: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    call().subscribe({
      next: (agent) => {
        this.agent.set(agent);
        this.notice.set(ok);
        this.busy.set(false);
        this.reload();
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || 'Update failed.');
        this.busy.set(false);
      },
    });
  }
}
