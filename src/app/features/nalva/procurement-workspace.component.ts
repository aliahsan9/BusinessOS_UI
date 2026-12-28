import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { ApiError } from '../../core/models/api-error.model';
import { InventoryAnalytics, InventorySummary } from '../../core/models/inventory.model';
import { NalvaAgentCard, NalvaApproval, NalvaExecution, NalvaKnowledge, NalvaTask } from '../../core/models/nalva.model';
import { PurchaseOrderDto } from '../../core/models/purchase-order.model';
import { SupplierDto } from '../../core/models/supplier.model';
import { InventoryService } from '../../core/services/inventory.service';
import { NalvaService } from '../../core/services/nalva.service';
import { PurchaseOrderService } from '../../core/services/purchase-order.service';
import { SupplierService } from '../../core/services/supplier.service';

@Component({
  selector: 'app-nalva-procurement-workspace',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './procurement-workspace.component.html',
  styleUrls: ['./nalva.shared.scss', './procurement-workspace.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaProcurementWorkspaceComponent implements OnInit {
  private readonly nalva = inject(NalvaService);
  private readonly inventoryApi = inject(InventoryService);
  private readonly purchaseOrdersApi = inject(PurchaseOrderService);
  private readonly suppliersApi = inject(SupplierService);

  readonly agent = signal<NalvaAgentCard | null>(null);
  readonly inventory = signal<InventoryAnalytics | null>(null);
  readonly lowStock = signal<InventorySummary[]>([]);
  readonly outOfStock = signal<InventorySummary[]>([]);
  readonly reorderProducts = signal<InventorySummary[]>([]);
  readonly purchaseOrders = signal<PurchaseOrderDto[]>([]);
  readonly suppliers = signal<SupplierDto[]>([]);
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
  readonly objective = signal('Review current stock and reorder levels. Identify products at risk, summarize recorded purchase history, and recommend next actions. Do not create or submit a purchase order without approval.');
  readonly priority = signal(2);

  ngOnInit(): void { this.reload(); }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    this.warning.set(null);
    const failed: string[] = [];

    forkJoin({
      agents: this.nalva.marketplace().pipe(catchError(() => { failed.push('agent catalog'); return of([] as NalvaAgentCard[]); })),
      inventory: this.inventoryApi.getAnalytics().pipe(catchError(() => { failed.push('inventory analytics'); return of(null); })),
      lowStock: this.inventoryApi.getLowStock().pipe(catchError(() => { failed.push('low-stock records'); return of([] as InventorySummary[]); })),
      outOfStock: this.inventoryApi.getOutOfStock().pipe(catchError(() => { failed.push('out-of-stock records'); return of([] as InventorySummary[]); })),
      reorder: this.inventoryApi.getReorderProducts().pipe(catchError(() => { failed.push('reorder suggestions'); return of([] as InventorySummary[]); })),
      orders: this.purchaseOrdersApi.getAll({ page: 1, pageSize: 10, sortBy: 'purchaseDate', sortOrder: 'desc' })
        .pipe(catchError(() => { failed.push('purchase orders'); return of({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPreviousPage: false, hasNextPage: false }); })),
      suppliers: this.suppliersApi.getAll({ page: 1, pageSize: 10, sortBy: 'name', sortOrder: 'asc' })
        .pipe(catchError(() => { failed.push('suppliers'); return of({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPreviousPage: false, hasNextPage: false }); })),
      tasks: this.nalva.tasks('procurement').pipe(catchError(() => { failed.push('agent task queue'); return of([] as NalvaTask[]); })),
      executions: this.nalva.executions('procurement').pipe(catchError(() => { failed.push('execution history'); return of([] as NalvaExecution[]); })),
      approvals: this.nalva.approvals().pipe(catchError(() => { failed.push('approvals'); return of([] as NalvaApproval[]); })),
      knowledge: this.nalva.knowledge('procurement').pipe(catchError(() => { failed.push('agent knowledge'); return of([] as NalvaKnowledge[]); })),
    }).subscribe({
      next: (data) => {
        const agent = data.agents.find((item) => item.key.toLowerCase() === 'procurement')
          ?? data.agents.find((item) => item.key.toLowerCase().includes('procurement'));
        this.agent.set(agent ?? null);
        this.inventory.set(data.inventory);
        this.lowStock.set(data.lowStock);
        this.outOfStock.set(data.outOfStock);
        this.reorderProducts.set(data.reorder);
        this.purchaseOrders.set(data.orders.items);
        this.suppliers.set(data.suppliers.items);
        this.tasks.set(data.tasks);
        this.executions.set(data.executions);
        this.approvals.set(data.approvals.filter((item) =>
          item.agentKey.toLowerCase() === 'procurement' && item.status.toLowerCase() === 'pending'));
        this.knowledge.set(data.knowledge);
        this.warning.set(failed.length ? `Some sections could not be loaded: ${failed.join(', ')}.` : null);
        if (!agent && !failed.includes('agent catalog')) {
          this.warning.set([this.warning(), 'The Procurement Agent is not present in this tenant\'s catalog.'].filter(Boolean).join(' '));
        }
        this.loading.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(err.detail || err.title || 'Could not load the procurement workspace.');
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
    const request = this.isActive ? this.nalva.deactivate('procurement') : this.nalva.activate('procurement');
    request.subscribe({
      next: (updated) => {
        this.agent.set({ ...current, ...updated });
        this.notice.set(this.isActive ? 'Procurement Agent activated.' : 'Procurement Agent deactivated.');
        this.working.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(this.describeError(err, 'Could not update Procurement Agent status.'));
        this.working.set(false);
      },
    });
  }

  enqueue(): void {
    const objective = this.objective().trim();
    if (!objective || !this.isActive || this.working()) return;
    this.working.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.nalva.enqueue('procurement', objective, { priority: this.priority() }).subscribe({
      next: (task) => {
        this.tasks.update((rows) => [task, ...rows]);
        this.objective.set('');
        this.notice.set(`Task ${task.id} queued. Current status: ${task.status}.`);
        this.working.set(false);
      },
      error: (err: ApiError) => {
        this.error.set(this.describeError(err, 'Could not queue the procurement task.'));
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
      action === 'cancel' ? this.nalva.cancelTask(task.id) :
      action === 'pause' ? this.nalva.pauseTask(task.id) :
      action === 'resume' ? this.nalva.resumeTask(task.id) :
      this.nalva.retryTask(task.id);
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
    if (err.status === 403) return 'Your account does not have permission to manage this Procurement Agent.';
    if (err.status === 404) return 'A requested resource is not available on the running backend. Update/restart the backend and verify its API version.';
    return err.detail || err.title || fallback;
  }
}
