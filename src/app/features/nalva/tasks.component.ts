import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NalvaService } from '../../core/services/nalva.service';
import { NalvaAgentCard, NalvaTask } from '../../core/models/nalva.model';
import { ApiError } from '../../core/models/api-error.model';

@Component({
  selector: 'app-nalva-tasks',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './tasks.component.html',
  styleUrls: ['./tasks.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaTasksComponent implements OnInit {
  private readonly api = inject(NalvaService);

  readonly tasks = signal<NalvaTask[]>([]);
  readonly agents = signal<NalvaAgentCard[]>([]);
  readonly loading = signal(true);
  readonly agentsLoading = signal(true);
  readonly error = signal<string | null>(null);
  readonly agentError = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly savingId = signal<string | null>(null);
  readonly enqueueing = signal(false);
  readonly selectedAgentFilter = signal('');
  readonly queueAgentKey = signal('');
  readonly objective = signal('');
  readonly statusFilter = signal('');

  readonly activeAgents = computed(() => this.agents().filter(agent =>
    agent.status?.toLowerCase() === 'active'));
  readonly queuedCount = computed(() => this.tasks().filter(task => task.status === 'Queued').length);
  readonly runningCount = computed(() => this.tasks().filter(task => task.status === 'Running').length);
  readonly failedCount = computed(() => this.tasks().filter(task => task.status === 'Failed').length);

  ngOnInit(): void {
    this.api.marketplace().subscribe({
      next: (rows) => {
        this.agents.set(rows);
        const active = rows.find(agent => agent.status?.toLowerCase() === 'active');
        if (active && !this.queueAgentKey()) this.queueAgentKey.set(active.key);
        this.agentsLoading.set(false);
      },
      error: (err: ApiError) => {
        this.agentError.set(this.describeError(err, 'Could not load the agent catalog.'));
        this.agentsLoading.set(false);
      },
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.tasks(
      this.selectedAgentFilter() || undefined,
      this.statusFilter() || undefined,
    ).subscribe({
      next: (rows) => {
        this.tasks.set(rows);
        this.loading.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(this.describeError(err, 'Could not load the agent task queue.'));
        this.loading.set(false);
      },
    });
  }

  onAgentFilterChange(value: string): void {
    this.selectedAgentFilter.set(value);
    this.load();
  }

  onStatusFilterChange(value: string): void {
    this.statusFilter.set(value);
    this.load();
  }

  enqueue(): void {
    const key = this.queueAgentKey().trim();
    const objective = this.objective().trim();
    if (!key || !objective || this.enqueueing()) return;

    const agent = this.activeAgents().find(item => item.key === key);
    if (!agent) {
      this.error.set('Choose an active agent before queuing work. Activate an agent in My agents first.');
      return;
    }

    this.enqueueing.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.enqueue(key, objective).subscribe({
      next: (task) => {
        this.objective.set('');
        this.notice.set(`Task queued for ${agent.name}. Status: ${task.status}.`);
        this.enqueueing.set(false);
        this.load();
      },
      error: (err: ApiError) => {
        this.error.set(this.describeError(err, 'The task was not queued. No work was scheduled.'));
        this.enqueueing.set(false);
      },
    });
  }

  act(task: NalvaTask, action: 'cancel' | 'pause' | 'resume' | 'retry'): void {
    if (this.savingId()) return;
    this.savingId.set(task.id);
    this.error.set(null);
    this.notice.set(null);

    const request =
      action === 'cancel' ? this.api.cancelTask(task.id) :
      action === 'pause' ? this.api.pauseTask(task.id) :
      action === 'resume' ? this.api.resumeTask(task.id) :
      this.api.retryTask(task.id);

    request.subscribe({
      next: (updated) => {
        this.notice.set(`Task ${action} completed. Current status: ${updated.status}.`);
        this.savingId.set(null);
        this.load();
      },
      error: (err: ApiError) => {
        this.error.set(this.describeError(err, `Could not ${action} this task. Its previous status was kept.`));
        this.savingId.set(null);
      },
    });
  }

  agentName(key: string): string {
    return this.agents().find(agent => agent.key === key)?.name ?? key;
  }

  canPause(task: NalvaTask): boolean {
    return task.status === 'Queued' || task.status === 'Running';
  }

  canCancel(task: NalvaTask): boolean {
    return task.status !== 'Completed' && task.status !== 'Cancelled' && task.status !== 'Failed';
  }

  private describeError(err: ApiError, fallback: string): string {
    if (err.status === 403) return 'Your account does not have permission to view or manage Nalva tasks.';
    if (err.status === 404) return 'The requested task or agent is no longer available in this workspace.';
    return err.detail || err.title || fallback;
  }
}
