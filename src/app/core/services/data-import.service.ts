import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_ENDPOINTS } from '../constants/api.constants';
import {
  CommitDataImportRequest,
  DataImportCommitResponse,
  DataImportHistoryItemDto,
  ImportEntityType,
  ImportPreflightRequest,
  ImportPreflightResponse,
  ImportPreviewResponse,
} from '../models/data-import.model';

@Injectable({ providedIn: 'root' })
export class DataImportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  downloadTemplate(entityType: ImportEntityType, format: 'csv' | 'xlsx' = 'csv'): Observable<Blob> {
    return this.http.get(`${this.baseUrl}${API_ENDPOINTS.dataImports.template(entityType)}`, {
      params: { format },
      responseType: 'blob',
      withCredentials: true,
    });
  }

  preview(entityType: ImportEntityType, file: File): Observable<ImportPreviewResponse> {
    const form = new FormData();
    form.append('entityType', entityType);
    form.append('file', file, file.name);

    return this.http.post<ImportPreviewResponse>(
      `${this.baseUrl}${API_ENDPOINTS.dataImports.preview}`,
      form,
      { withCredentials: true },
    );
  }

  preflight(request: ImportPreflightRequest): Observable<ImportPreflightResponse> {
    return this.http.post<ImportPreflightResponse>(
      `${this.baseUrl}${API_ENDPOINTS.dataImports.preflight}`,
      request,
      { withCredentials: true },
    );
  }

  commit(request: CommitDataImportRequest): Observable<DataImportCommitResponse> {
    return this.http.post<DataImportCommitResponse>(
      `${this.baseUrl}${API_ENDPOINTS.dataImports.commit}`,
      request,
      { withCredentials: true },
    );
  }

  history(limit = 25): Observable<DataImportHistoryItemDto[]> {
    return this.http.get<DataImportHistoryItemDto[]>(
      `${this.baseUrl}${API_ENDPOINTS.dataImports.history}`,
      { params: { limit }, withCredentials: true },
    );
  }

  downloadFailedRows(batchId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}${API_ENDPOINTS.dataImports.failedRows(batchId)}`, {
      responseType: 'blob',
      withCredentials: true,
    });
  }
}
