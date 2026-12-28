import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NalvaAutomationComponent } from './automation.component';
import { NalvaService } from '../../core/services/nalva.service';
import { NalvaAgentCard, NalvaWorkflow } from '../../core/models/nalva.model';

describe('NalvaAutomationComponent', () => {
  let fixture: ComponentFixture<NalvaAutomationComponent>;
  let component: NalvaAutomationComponent;
  let api: jasmine.SpyObj<NalvaService>;

  const agent: NalvaAgentCard = {
    key: 'sales',
    name: 'Sales',
    description: 'Sales agent',
    role: 'Sales',
    category: 'Sales',
    status: 'Active',
    health: 'Healthy',
    isCustom: false,
    isCore: true,
    autonomyLevel: 2,
    responsibilities: [],
    executions: 0,
    tokens: 0,
    estimatedCostUsd: 0,
  };

  const workflow: NalvaWorkflow = {
    id: 'workflow-1',
    key: 'daily-check',
    name: 'Daily check',
    description: 'Review daily operations',
    triggerKind: 'Scheduled',
    intervalMinutes: 1440,
    isActive: true,
    steps: [],
    version: 1,
  };

  beforeEach(async () => {
    api = jasmine.createSpyObj('NalvaService', [
      'workflows',
      'workflowRuns',
      'tasks',
      'approvals',
      'executions',
      'myAgents',
      'setWorkflowActive',
      'runWorkflow',
      'testWorkflow',
      'pauseTask',
      'resumeTask',
      'retryTask',
      'cancelTask',
    ]);

    api.workflows.and.returnValue(of([workflow]));
    api.workflowRuns.and.returnValue(of([]));
    api.tasks.and.returnValue(of([]));
    api.approvals.and.returnValue(of([]));
    api.executions.and.returnValue(of([]));
    api.myAgents.and.returnValue(of([agent]));

    await TestBed.configureTestingModule({
      imports: [NalvaAutomationComponent],
      providers: [
        provideRouter([]),
        { provide: NalvaService, useValue: api },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NalvaAutomationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads automation data from the implemented Nalva endpoints', () => {
    expect(api.workflows).toHaveBeenCalled();
    expect(api.workflowRuns).toHaveBeenCalled();
    expect(api.tasks).toHaveBeenCalled();
    expect(api.approvals).toHaveBeenCalledWith('Pending');
    expect(api.executions).toHaveBeenCalled();
    expect(component.workflows()).toEqual([workflow]);
    expect(component.activeWorkflows()).toBe(1);
    expect(component.scheduledWorkflows()).toBe(1);
    expect(component.agents()[0].key).toBe('sales');
    expect(component.loading()).toBeFalse();
  });

  it('keeps the page usable when one supported endpoint fails', () => {
    api.workflowRuns.and.returnValue(throwError(() => ({ status: 500 })));
    component.load();

    expect(component.workflows()).toEqual([workflow]);
    expect(component.partialErrors()).toContain('Workflow history');
    expect(component.loading()).toBeFalse();
  });
});
