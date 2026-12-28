import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NalvaSupportWorkspaceComponent } from './support-workspace.component';
import { NalvaService } from '../../core/services/nalva.service';
import { NalvaAgentCard, NalvaTask } from '../../core/models/nalva.model';

describe('NalvaSupportWorkspaceComponent', () => {
  let fixture: ComponentFixture<NalvaSupportWorkspaceComponent>;
  let component: NalvaSupportWorkspaceComponent;
  let api: jasmine.SpyObj<NalvaService>;

  const agent: NalvaAgentCard = {
    key: 'support',
    name: 'AI Customer Support',
    description: 'Support agent',
    role: 'Customer support agent',
    category: 'Customer Support',
    status: 'Active',
    health: 'Healthy',
    isCustom: false,
    isCore: true,
    autonomyLevel: 1,
    responsibilities: [],
    executions: 0,
    tokens: 0,
    estimatedCostUsd: 0,
  };

  const task: NalvaTask = {
    id: 'task-1',
    agentKey: 'support',
    objective: 'Review a return request',
    status: 'Queued',
    priority: 2,
    runAfter: new Date().toISOString(),
    attempt: 0,
    createdAt: new Date().toISOString(),
  };

  beforeEach(async () => {
    api = jasmine.createSpyObj('NalvaService', [
      'myAgents', 'tasks', 'executions', 'approvals', 'knowledge', 'enqueue',
      'activate', 'pauseTask', 'resumeTask', 'retryTask', 'cancelTask',
    ]);
    api.myAgents.and.returnValue(of([agent]));
    api.tasks.and.returnValue(of([task]));
    api.executions.and.returnValue(of([]));
    api.approvals.and.returnValue(of([]));
    api.knowledge.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [NalvaSupportWorkspaceComponent],
      providers: [
        provideRouter([]),
        { provide: NalvaService, useValue: api },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NalvaSupportWorkspaceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads support data from the existing tenant-scoped Nalva APIs', () => {
    expect(api.myAgents).toHaveBeenCalled();
    expect(api.tasks).toHaveBeenCalledWith('support');
    expect(api.executions).toHaveBeenCalledWith('support');
    expect(api.knowledge).toHaveBeenCalledWith('support');
    expect(component.agent()?.key).toBe('support');
    expect(component.tasks()).toEqual([task]);
    expect(component.isActive()).toBeTrue();
    expect(component.loading()).toBeFalse();
  });

  it('keeps available support data visible when an optional section fails', () => {
    api.knowledge.and.returnValue(throwError(() => ({ status: 500 })));
    component.load();

    expect(component.tasks()).toEqual([task]);
    expect(component.partialErrors()).toContain('Support knowledge');
    expect(component.loading()).toBeFalse();
  });

  it('queues a support objective through the existing agent task endpoint', () => {
    api.enqueue.and.returnValue(of(task));
    component.objective.set('Review a return request');
    component.enqueueTask();

    expect(api.enqueue).toHaveBeenCalledWith('support', 'Review a return request', { priority: 2 });
    expect(component.tasks()[0]).toEqual(task);
    expect(component.objective()).toBe('');
    expect(component.working()).toBeFalse();
  });
});
