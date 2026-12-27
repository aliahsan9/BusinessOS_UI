import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { NalvaService } from '../../core/services/nalva.service';
import { NalvaModel, NalvaSettings } from '../../core/models/nalva.model';

@Component({
  selector: 'app-nalva-settings',
  standalone: true,
  imports: [],
  templateUrl: './settings.component.html',
  styleUrls: ['./nalva.shared.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaSettingsComponent implements OnInit {
  private readonly api = inject(NalvaService);
  readonly settings = signal<NalvaSettings | null>(null);
  readonly models = signal<NalvaModel[]>([]);
  readonly notice = signal<string | null>(null);
  readonly emergencyStopError = signal<string | null>(null);
  readonly savingEmergencyStop = signal(false);

  ngOnInit(): void {
    this.api.settings().subscribe({ next: (value) => this.settings.set(value) });
    this.api.models().subscribe({ next: (rows) => this.models.set(rows) });
  }

  save(): void {
    const current = this.settings();
    if (!current) return;
    this.api.saveSettings({
      defaultModel: current.defaultModel,
      embeddingModel: current.embeddingModel,
      temperature: current.temperature,
      monthlyTokenBudget: current.monthlyTokenBudget,
      monthlyBudgetUsd: current.monthlyBudgetUsd,
      dailyExecutionLimit: current.dailyExecutionLimit,
      alertThresholdPercent: current.alertThresholdPercent,
      autonomyCeiling: current.autonomyCeiling,
      emergencyStopEnabled: current.emergencyStopEnabled,
    }).subscribe({
      next: (value) => { this.settings.set(value); this.notice.set('Settings saved. API keys stay on the server.'); },
      error: (error: unknown) => this.notice.set(this.errorMessage(error)),
    });
  }

  toggleEmergencyStop(): void {
    const current = this.settings();
    if (!current || this.savingEmergencyStop()) return;

    const enabled = !current.emergencyStopEnabled;
    this.savingEmergencyStop.set(true);
    this.emergencyStopError.set(null);
    this.notice.set(null);

    this.api.saveSettings({ emergencyStopEnabled: enabled }).subscribe({
      next: (value) => {
        this.settings.set(value);
        this.notice.set(enabled
          ? 'Emergency stop enabled. New runs are blocked and queued work is paused.'
          : 'Emergency stop cleared. Paused tasks will remain paused until you resume them.');
        this.savingEmergencyStop.set(false);
      },
      error: (error: unknown) => {
        this.emergencyStopError.set(this.errorMessage(error));
        this.savingEmergencyStop.set(false);
      },
    });
  }

  private errorMessage(error: unknown): string {
    const response = error as {
      detail?: string;
      title?: string;
      error?: { detail?: string; title?: string };
    };
    return response?.error?.detail
      || response?.error?.title
      || response?.detail
      || response?.title
      || 'The settings change could not be saved. Please try again.';
  }

  patch(partial: Partial<NalvaSettings>): void {
    const current = this.settings();
    if (current) this.settings.set({ ...current, ...partial });
  }
}
