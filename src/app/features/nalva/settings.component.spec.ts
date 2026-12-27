import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { NalvaSettings, NalvaModel } from '../../core/models/nalva.model';
import { NalvaService } from '../../core/services/nalva.service';
import { NalvaSettingsComponent } from './settings.component';

describe('NalvaSettingsComponent emergency stop', () => {
  let fixture: ComponentFixture<NalvaSettingsComponent>;
  let component: NalvaSettingsComponent;
  let api: jasmine.SpyObj<NalvaService>;

  const baseSettings: NalvaSettings = {
    defaultModel: 'gpt-4o-mini',
    embeddingModel: 'text-embedding-3-small',
    temperature: 0.2,
    monthlyTokenBudget: 2_000_000,
    monthlyBudgetUsd: 50,
    dailyExecutionLimit: 200,
    alertThresholdPercent: 80,
    costAlert: false,
    autonomyCeiling: 3,
    emergencyStopEnabled: false,
    tokensUsedThisMonth: 0,
    estimatedSpendThisMonthUsd: 0,
    pricingVersion: 'test',
  };

  beforeEach(async () => {
    api = jasmine.createSpyObj<NalvaService>('NalvaService', ['settings', 'models', 'saveSettings']);
    api.settings.and.returnValue(of(baseSettings));
    api.models.and.returnValue(of([] as NalvaModel[]));
    api.saveSettings.and.returnValue(of({ ...baseSettings, emergencyStopEnabled: true }));

    await TestBed.configureTestingModule({
      imports: [NalvaSettingsComponent],
      providers: [{ provide: NalvaService, useValue: api }],
    }).compileComponents();

    fixture = TestBed.createComponent(NalvaSettingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('persists the emergency stop and updates the UI only after the API confirms it', () => {
    component.toggleEmergencyStop();

    expect(api.saveSettings).toHaveBeenCalledWith({ emergencyStopEnabled: true });
    expect(component.settings()?.emergencyStopEnabled).toBeTrue();
    expect(component.notice()).toContain('Emergency stop enabled');
    expect(component.savingEmergencyStop()).toBeFalse();
  });

  it('does not submit a stale emergency-stop state when saving unrelated settings', () => {
    api.saveSettings.and.returnValue(of(baseSettings));

    component.save();

    const saved = api.saveSettings.calls.mostRecent().args[0] as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(saved, 'emergencyStopEnabled')).toBeFalse();
  });

  it('keeps the stop disabled and displays an error when the API rejects the change', () => {
    api.saveSettings.and.returnValue(throwError(() => ({ error: { detail: 'Owner permission is required.' } })));

    component.toggleEmergencyStop();

    expect(component.settings()?.emergencyStopEnabled).toBeFalse();
    expect(component.emergencyStopError()).toBe('Owner permission is required.');
    expect(component.savingEmergencyStop()).toBeFalse();
  });
});
