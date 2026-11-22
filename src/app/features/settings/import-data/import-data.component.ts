import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ROUTES } from '../../../core/constants/route.constants';
import { PermissionCodes } from '../../../core/constants/permission.constants';
import { DataImportService } from '../../../core/services/data-import.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TokenService } from '../../../core/services/token.service';
import {
  DataImportCommitResponse,
  DataImportHistoryItemDto,
  ImportEntityType,
  ImportPreflightResponse,
  ImportPreviewResponse,
} from '../../../core/models/data-import.model';
import { AppBreadcrumbComponent } from '../../../shared/components/app-breadcrumb/app-breadcrumb.component';
import { AppPageHeaderComponent } from '../../../shared/components/app-page-header/app-page-header.component';
import { AppCardComponent } from '../../../shared/components/app-card/app-card.component';
import { AppButtonComponent } from '../../../shared/components/app-button/app-button.component';
import { AppAlertComponent } from '../../../shared/components/app-alert/app-alert.component';
import { AppSkeletonComponent } from '../../../shared/components/app-skeleton/app-skeleton.component';
import { ButtonVariant } from '../../../core/enums';

type ImportStep = 'choose' | 'map' | 'preview' | 'results';

interface EntityOption {
  id: ImportEntityType;
  label: string;
  available: boolean;
  help: string;
}

@Component({
  selector: 'app-import-data',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    AppBreadcrumbComponent,
    AppPageHeaderComponent,
    AppCardComponent,
    AppButtonComponent,
    AppAlertComponent,
    AppSkeletonComponent,
    DatePipe,
  ],
  templateUrl: './import-data.component.html',
  styleUrl: './import-data.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportDataComponent implements OnInit {
  readonly ButtonVariant = ButtonVariant;
  readonly routes = ROUTES;
  readonly breadcrumbs = [
    { label: 'Settings', route: ROUTES.settings.hub },
    { label: 'Import data', route: ROUTES.settings.importData },
  ];

  private readonly dataImport = inject(DataImportService);
  private readonly notification = inject(NotificationService);
  private readonly tokenService = inject(TokenService);

  readonly canImport = this.tokenService.hasPermission(PermissionCodes.settings.update);
  readonly step = signal<ImportStep>('choose');
  readonly loading = signal(false);
  readonly committing = signal(false);
  readonly error = signal<string | null>(null);
  readonly importValidRowsOnly = signal(false);
  readonly preflight = signal<ImportPreflightResponse | null>(null);

  readonly entityOptions: EntityOption[] = [
    { id: 'categories', label: 'Categories', available: true, help: 'Product categories used by your catalogue' },
    { id: 'products', label: 'Products & opening stock', available: true, help: 'SKU, prices, and current stock in PKR' },
    { id: 'customers', label: 'Customers', available: true, help: 'People and shops you sell to' },
    { id: 'suppliers', label: 'Suppliers', available: true, help: 'Vendors you buy from' },
    { id: 'sales', label: 'Historical sales', available: true, help: 'Past invoices (financial history — does not re-deduct stock)' },
    { id: 'purchases', label: 'Historical purchases', available: true, help: 'Past purchase orders (financial history)' },
    { id: 'expenses', label: 'Expenses', available: true, help: 'Rent, utilities, and other shop costs' },
    { id: 'customer-payments', label: 'Customer payments', available: true, help: 'Payments received against imported sales' },
    { id: 'supplier-payments', label: 'Supplier payments', available: true, help: 'Payments made against imported purchases' },
    { id: 'inventory-adjustments', label: 'Inventory adjustments', available: true, help: 'Stock corrections with an import key for safe retries' },
  ];

  selectedEntity: ImportEntityType = 'products';
  selectedFile: File | null = null;
  preview = signal<ImportPreviewResponse | null>(null);
  columnMapping = signal<Record<string, string | null>>({});
  commitResult = signal<DataImportCommitResponse | null>(null);
  history = signal<DataImportHistoryItemDto[]>([]);

  ngOnInit(): void {
    this.loadHistory();
  }

  selectedHelp(): string {
    return this.entityOptions.find((o) => o.id === this.selectedEntity)?.help ?? '';
  }

  isComingSoon(option: EntityOption): boolean {
    return !option.available;
  }

  onEntityChange(value: string): void {
    this.selectedEntity = value as ImportEntityType;
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.selectedFile = file;
    this.error.set(null);
  }

  downloadTemplate(format: 'csv' | 'xlsx' = 'csv'): void {
    this.dataImport.downloadTemplate(this.selectedEntity, format).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${this.selectedEntity}-import-template.${format}`;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.notification.error('Failed to download template.'),
    });
  }

  uploadPreview(): void {
    if (!this.selectedFile) {
      this.error.set('Choose a CSV or Excel (.xlsx) file to continue.');
      return;
    }

    const name = this.selectedFile.name.toLowerCase();
    if (name.endsWith('.xls') && !name.endsWith('.xlsx')) {
      this.error.set('Legacy Excel (.xls) is not supported. Save as .xlsx or CSV.');
      return;
    }

    if (!name.endsWith('.csv') && !name.endsWith('.xlsx') && !name.endsWith('.txt')) {
      this.error.set('Upload a .csv or .xlsx file.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.dataImport.preview(this.selectedEntity, this.selectedFile).subscribe({
      next: (response) => {
        this.preview.set(response);
        this.columnMapping.set({ ...response.suggestedMapping });
        this.step.set('map');
        this.loading.set(false);
        this.runPreflight(response);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.detail ?? err?.detail ?? err?.title ?? 'Import preview failed.');
      },
    });
  }

  goToPreview(): void {
    const current = this.preview();
    if (current) {
      this.runPreflight(current);
    }
    this.step.set('preview');
  }

  commitImport(): void {
    const currentPreview = this.preview();
    if (!currentPreview) return;

    const capacity = currentPreview.planCapacity;
    if (capacity && !capacity.withinLimit) {
      this.error.set(
        capacity.upgradeHint ??
          'This import exceeds your plan limits. Upgrade your subscription, then try again.',
      );
      return;
    }

    if (currentPreview.invalidRows > 0 && !this.importValidRowsOnly()) {
      this.error.set(
        `${currentPreview.invalidRows} row(s) have errors. Fix them, or enable “Import valid rows only” so failed rows are kept in a downloadable report (never silently discarded).`,
      );
      return;
    }

    this.committing.set(true);
    this.error.set(null);
    this.dataImport
      .commit({
        previewId: currentPreview.previewId,
        columnMapping: this.columnMapping(),
        importValidRowsOnly: this.importValidRowsOnly(),
      })
      .subscribe({
        next: (result) => {
          this.commitResult.set(result);
          this.step.set('results');
          this.committing.set(false);
          this.loadHistory();
          if (result.isIdempotentReplay) {
            this.notification.success('Identical file already imported — no duplicates created.');
          } else {
            this.notification.success('Import completed.');
          }
        },
        error: (err) => {
          this.committing.set(false);
          const detail =
            err?.error?.detail ??
            err?.error?.message ??
            err?.detail ??
            err?.title ??
            'Import commit failed.';
          this.error.set(detail);
        },
      });
  }

  downloadFailedRows(batchId: string): void {
    this.dataImport.downloadFailedRows(batchId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `failed-rows-${batchId}.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.notification.error('No failed rows available for this batch.'),
    });
  }

  resetFlow(): void {
    this.step.set('choose');
    this.preview.set(null);
    this.commitResult.set(null);
    this.selectedFile = null;
    this.error.set(null);
    this.preflight.set(null);
    this.importValidRowsOnly.set(false);
  }

  private runPreflight(preview: ImportPreviewResponse): void {
    this.dataImport
      .preflight({
        entityType: preview.entityType,
        createCount: preview.createCount,
        totalRows: preview.totalRows,
      })
      .subscribe({
        next: (result) => this.preflight.set(result),
        error: () => this.preflight.set(null),
      });
  }

  private loadHistory(): void {
    this.dataImport.history().subscribe({
      next: (items) => this.history.set(items),
      error: () => undefined,
    });
  }

  mappingEntries(): { key: string; label: string; required: boolean }[] {
    const preview = this.preview();
    if (!preview) return [];
    return preview.fields.map((f) => ({
      key: f.fieldKey,
      label: f.label,
      required: f.required,
    }));
  }

  updateMapping(fieldKey: string, value: string): void {
    this.columnMapping.update((map) => ({
      ...map,
      [fieldKey]: value || null,
    }));
  }

  csvColumns(): string[] {
    return this.preview()?.csvColumns ?? [];
  }
}
