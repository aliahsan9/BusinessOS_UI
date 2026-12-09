import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  AutopilotConfig,
  AutopilotOpsSnapshot,
  BusinessGoal,
  BusinessMemory,
  NalvaService,
} from '../../core/services/nalva.service';
import { ROUTES } from '../../core/constants/route.constants';
import type { ApiError } from '../../core/models/api-error.model';

type AutopilotTab = 'control' | 'ops' | 'goals' | 'memory';

@Component({
  selector: 'app-nalva-autopilot',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink],
  templateUrl: './autopilot.component.html',
  styleUrls: ['./nalva.shared.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaAutopilotComponent implements OnInit {
  private readonly api = inject(NalvaService);
  readonly routes = ROUTES;
  readonly tab = signal<AutopilotTab>('control');
  readonly config = signal<AutopilotConfig | null>(null);
  readonly ops = signal<AutopilotOpsSnapshot | null>(null);
  readonly goals = signal<BusinessGoal[]>([]);
  readonly memory = signal<BusinessMemory[]>([]);
  readonly loading = signal(true);
  readonly acting = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  readonly mode = signal('Supervised');
  readonly salesTarget = signal<number | null>(null);
  readonly marketingBudget = signal<number | null>(null);
  readonly spendLimit = signal<number | null>(500);
  readonly scenarioKey = signal('procurement-daily-monitor');

  readonly goalName = signal('');
  readonly goalMetric = signal('monthly_revenue');
  readonly goalTarget = signal(0);

  readonly memoryKind = signal('communication_style');
  readonly memoryTitle = signal('');
  readonly memoryContent = signal('');
  readonly memorySource = signal('owner');

  readonly scenarios = [
    { key: 'procurement-daily-monitor', label: 'Daily inventory monitor' },
    { key: 'low-stock-to-procurement', label: 'Inventory restocking' },
    { key: 'overdue-payment-followup', label: 'Overdue payments' },
    { key: 'financial-monitoring', label: 'Financial monitoring' },
    { key: 'customer-support-automation', label: 'Customer support' },
    { key: 'autonomous-marketing-weekly', label: 'Marketing weekly' },
    { key: 'autonomous-lead-generation', label: 'Sales lead generation' },
    { key: 'revenue-growth-collaboration', label: 'Revenue growth' },
    { key: 'product-launch-collaboration', label: 'Product launch' },
  ];

  ngOnInit(): void {
    this.reload();
  }

  setTab(tab: AutopilotTab): void {
    this.tab.set(tab);
    if (tab === 'ops') this.refreshOps();
    if (tab === 'goals') this.refreshGoals();
    if (tab === 'memory') this.refreshMemory();
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.autopilotConfig().subscribe({
      next: (value) => {
        this.config.set(value);
        this.mode.set(value.mode);
        this.salesTarget.set(value.monthlySalesTarget ?? null);
        this.marketingBudget.set(value.marketingBudgetMonthly ?? null);
        this.spendLimit.set(value.spendingLimitPerAction ?? 500);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(this.message(err));
      },
    });
  }

  activate(): void {
    this.acting.set(true);
    this.api.activateAutopilot({
      mode: this.mode(),
      activateRecommendedAgents: true,
      scenarioKeys: this.scenarios.map((s) => s.key).slice(0, 5),
    }).subscribe({
      next: (value) => {
        this.config.set(value);
        this.notice.set(`Autopilot activated in ${value.mode} mode.`);
        this.acting.set(false);
      },
      error: (err: unknown) => {
        this.error.set(this.message(err));
        this.acting.set(false);
      },
    });
  }

  saveConfig(): void {
    this.acting.set(true);
    this.api.saveAutopilotConfig({
      mode: this.mode(),
      monthlySalesTarget: this.salesTarget() ?? undefined,
      marketingBudgetMonthly: this.marketingBudget() ?? undefined,
      spendingLimitPerAction: this.spendLimit() ?? undefined,
      isEnabled: true,
    }).subscribe({
      next: (value) => {
        this.config.set(value);
        this.notice.set('Autopilot policies saved. Enforcement is server-side.');
        this.acting.set(false);
      },
      error: (err: unknown) => {
        this.error.set(this.message(err));
        this.acting.set(false);
      },
    });
  }

  emergencyStop(): void {
    this.acting.set(true);
    this.api.autopilotEmergencyStop().subscribe({
      next: (value) => {
        this.config.set(value);
        this.notice.set('Emergency stop engaged. Autonomous external actions are blocked.');
        this.acting.set(false);
        this.refreshOps();
      },
      error: (err: unknown) => {
        this.error.set(this.message(err));
        this.acting.set(false);
      },
    });
  }

  clearStop(): void {
    this.acting.set(true);
    this.api.clearAutopilotEmergencyStop().subscribe({
      next: (value) => {
        this.config.set(value);
        this.notice.set('Emergency stop cleared.');
        this.acting.set(false);
      },
      error: (err: unknown) => {
        this.error.set(this.message(err));
        this.acting.set(false);
      },
    });
  }

  pauseAll(): void {
    this.acting.set(true);
    this.api.pauseAllAutopilotAgents().subscribe({
      next: (value) => {
        this.config.set(value);
        this.notice.set('All active agents paused.');
        this.acting.set(false);
      },
      error: (err: unknown) => {
        this.error.set(this.message(err));
        this.acting.set(false);
      },
    });
  }

  clearPauses(): void {
    this.api.clearAutopilotAgentPauses().subscribe({
      next: (value) => {
        this.config.set(value);
        this.notice.set('Agent pauses cleared.');
      },
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  runScenario(dryRun: boolean): void {
    this.acting.set(true);
    this.api.runAutopilotScenario(this.scenarioKey(), dryRun).subscribe({
      next: (result) => {
        this.notice.set(`${result.scenarioKey}: ${result.status} — ${result.summary}`);
        this.acting.set(false);
        this.refreshOps();
      },
      error: (err: unknown) => {
        this.error.set(this.message(err));
        this.acting.set(false);
      },
    });
  }

  refreshOps(): void {
    this.api.autopilotOps().subscribe({
      next: (value) => this.ops.set(value),
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  stopRun(id: string): void {
    this.api.stopAutopilotWorkflow(id).subscribe({
      next: () => {
        this.notice.set('Workflow stopped.');
        this.refreshOps();
      },
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  refreshGoals(): void {
    this.api.autopilotGoals().subscribe({
      next: (rows) => this.goals.set(rows),
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  createGoal(): void {
    const now = new Date();
    const end = new Date(now);
    end.setMonth(end.getMonth() + 1);
    this.api.createAutopilotGoal({
      name: this.goalName(),
      metricKey: this.goalMetric(),
      targetValue: this.goalTarget(),
      periodStartUtc: now.toISOString(),
      periodEndUtc: end.toISOString(),
    }).subscribe({
      next: () => {
        this.goalName.set('');
        this.refreshGoals();
        this.notice.set('Goal created. Actuals update only from measured records.');
      },
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  refreshGoal(id: string): void {
    this.api.refreshAutopilotGoal(id).subscribe({
      next: () => this.refreshGoals(),
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  refreshMemory(): void {
    this.api.autopilotMemory().subscribe({
      next: (rows) => this.memory.set(rows),
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  addMemory(): void {
    this.api.createAutopilotMemory({
      kind: this.memoryKind(),
      title: this.memoryTitle(),
      content: this.memoryContent(),
      sourceAttribution: this.memorySource(),
    }).subscribe({
      next: () => {
        this.memoryTitle.set('');
        this.memoryContent.set('');
        this.refreshMemory();
        this.notice.set('Memory stored with source attribution (cannot grant permissions).');
      },
      error: (err: unknown) => this.error.set(this.message(err)),
    });
  }

  private message(err: unknown): string {
    if (err instanceof Error) return err.message;

    if (err && typeof err === 'object') {
      const apiError = err as Partial<ApiError>;
      return apiError.detail || apiError.title || 'Request failed.';
    }

    return 'Request failed.';
  }
}
