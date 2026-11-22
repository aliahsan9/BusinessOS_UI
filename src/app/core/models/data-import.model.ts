export type ImportEntityType =
  | 'products'
  | 'customers'
  | 'suppliers'
  | 'categories'
  | 'sales'
  | 'purchases'
  | 'expenses'
  | 'customer-payments'
  | 'supplier-payments'
  | 'inventory-adjustments';

export interface ImportFieldMappingDto {
  fieldKey: string;
  label: string;
  required: boolean;
  sourceColumn: string | null;
}

export interface ImportPreviewRowDto {
  rowNumber: number;
  action: string;
  naturalKey: string;
  errors: string[];
  values: Record<string, string>;
}

export interface ImportPlanCapacityDto {
  resource: string;
  currentUsage: number;
  maximum: number;
  remaining: number;
  rowsInFile: number;
  createCount: number;
  rowsExceedingLimit: number;
  withinLimit: boolean;
  upgradeHint: string | null;
}

export interface ImportPreviewResponse {
  previewId: string;
  entityType: string;
  fileName: string;
  format: string;
  contentHash: string;
  csvColumns: string[];
  fields: ImportFieldMappingDto[];
  suggestedMapping: Record<string, string | null>;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  createCount: number;
  updateCount: number;
  previewRows: ImportPreviewRowDto[];
  planCapacity: ImportPlanCapacityDto | null;
  duplicateBatchDetected: boolean;
}

export interface CommitDataImportRequest {
  previewId: string;
  columnMapping?: Record<string, string | null>;
  importValidRowsOnly?: boolean;
}

export interface DataImportCommitResponse {
  batchId: string;
  entityType: string;
  fileName: string;
  status: string;
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
  failedRowCount: number;
  isIdempotentReplay: boolean;
  errors: string[];
}

export interface DataImportHistoryItemDto {
  id: string;
  entityType: string;
  fileName: string;
  status: string;
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
  createdAt: string;
  importedByUserId: string | null;
  contentHash: string | null;
  hasFailedRows: boolean;
}

export interface ImportPreflightRequest {
  entityType: string;
  createCount: number;
  totalRows: number;
}

export interface ImportPreflightResponse {
  entityType: string;
  resource: string | null;
  currentUsage: number;
  maximum: number;
  remaining: number;
  createCount: number;
  totalRows: number;
  rowsExceedingLimit: number;
  withinLimit: boolean;
  subscriptionStatus: string;
  planName: string;
  message: string | null;
  upgradeHint: string | null;
}
