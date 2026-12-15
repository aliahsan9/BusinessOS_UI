import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { BaseApiService } from './base-api.service';
import { API_ENDPOINTS } from '../constants/api.constants';
import {
  BrandProfile,
  CalendarResponse,
  Campaign,
  ConnectedAccount,
  ConnectedAccountsResponse,
  ContentAsset,
  ContentItem,
  GenerateGraphicRequest,
  MarketingPolicy,
  OverviewStats,
  PerformanceReport,
  PublishJob,
  ResearchReport,
  ScheduleContentRequest,
  SyncAnalyticsResult,
  UpdateContentRequest,
} from '../models/marketing.model';

@Injectable({ providedIn: 'root' })
export class MarketingService extends BaseApiService {
  private readonly api = API_ENDPOINTS.marketing;

  overview(): Observable<OverviewStats> {
    return this.get<OverviewStats>(this.api.overview);
  }

  brand(): Observable<BrandProfile | null> {
    return this.get<BrandProfile | null>(this.api.brand);
  }

  createBrand(body: Partial<BrandProfile>): Observable<BrandProfile> {
    return this.post<BrandProfile>(this.api.brand, body);
  }

  saveBrand(body: Partial<BrandProfile>): Observable<BrandProfile> {
    return this.put<BrandProfile>(this.api.brand, body);
  }

  campaigns(status?: string): Observable<Campaign[]> {
    return this.get<Campaign[]>(this.api.campaigns, { status });
  }

  campaign(id: string): Observable<Campaign> {
    return this.get<Campaign>(`${this.api.campaigns}/${id}`);
  }

  createCampaign(body: { title: string; objective: string; targetAudience?: string; strategyBody?: string }): Observable<Campaign> {
    return this.post<Campaign>(this.api.campaigns, body);
  }

  updateCampaign(id: string, body: { title: string; objective: string; targetAudience?: string; strategyBody?: string; startDate?: string | null; endDate?: string | null; budget?: number | null; channel?: string; status?: string }): Observable<Campaign> {
    return this.put<Campaign>(`${this.api.campaigns}/${id}`, body);
  }

  deleteCampaign(id: string): Observable<void> {
    return this.delete<void>(`${this.api.campaigns}/${id}`);
  }

  pauseCampaign(id: string): Observable<Campaign> {
    return this.post<Campaign>(`${this.api.campaigns}/${id}/pause`, {});
  }

  resumeCampaign(id: string): Observable<Campaign> {
    return this.post<Campaign>(`${this.api.campaigns}/${id}/resume`, {});
  }

  content(params?: { status?: string; campaignId?: string }): Observable<ContentItem[]> {
    return this.get<ContentItem[]>(this.api.content, params);
  }

  createContent(body: { title: string; body: string; platform?: string; contentType?: string; campaignId?: string | null }): Observable<ContentItem> {
    return this.post<ContentItem>(this.api.content, body);
  }

  contentItem(id: string): Observable<ContentItem> {
    return this.get<ContentItem>(`${this.api.content}/${id}`);
  }

  updateContent(id: string, body: UpdateContentRequest): Observable<ContentItem> {
    return this.put<ContentItem>(`${this.api.content}/${id}`, body);
  }

  archiveContent(id: string): Observable<ContentItem> {
    return this.post<ContentItem>(`${this.api.content}/${id}/archive`, {});
  }

  submitForReview(id: string): Observable<ContentItem> {
    return this.post<ContentItem>(`${this.api.content}/${id}/submit`, {});
  }

  approveContent(id: string, fingerprint?: string | null): Observable<ContentItem> {
    const query = fingerprint ? `?fingerprint=${encodeURIComponent(fingerprint)}` : '';
    return this.post<ContentItem>(`${this.api.content}/${id}/approve${query}`, {});
  }

  rejectContent(id: string, reason = "Rejected by reviewer."): Observable<ContentItem> {
    return this.post<ContentItem>(`${this.api.content}/${id}/reject`, { reason });
  }

  calendar(params: { from: string; to: string; view?: string }): Observable<ContentItem[]> {
    return this.get<CalendarResponse>(this.api.calendar, params).pipe(
      map((response) => response?.items ?? []),
    );
  }

  schedule(id: string, body: ScheduleContentRequest): Observable<PublishJob> {
    return this.post<PublishJob>(`${this.api.content}/${id}/schedule`, body);
  }

  reschedule(contentId: string, runAtUtc: string): Observable<unknown> {
    return this.post<unknown>('/marketing/calendar/reschedule', { contentId, runAtUtc });
  }

  cancelSchedule(id: string): Observable<ContentItem> {
    return this.post<ContentItem>(`${this.api.content}/${id}/cancel-schedule`, {});
  }

  assets(params?: { contentItemId?: string; campaignId?: string }): Observable<ContentAsset[]> {
    return this.get<ContentAsset[]>(this.api.assets, params);
  }

  generateGraphic(body: GenerateGraphicRequest): Observable<ContentAsset> {
    return this.post<ContentAsset>(`${this.api.assets}/graphic`, body);
  }

  research(kind?: string): Observable<ResearchReport[]> {
    return this.get<ResearchReport[]>(this.api.research, { kind });
  }

  createResearch(body: { title: string; kind?: string; description?: string; body: string; sourcesJson?: string }): Observable<ResearchReport> {
    return this.post<ResearchReport>(this.api.research, body);
  }

  createPolicy(body: { name: string; description?: string; rulesJson?: string; enabled?: boolean }): Observable<MarketingPolicy> {
    return this.post<MarketingPolicy>(this.api.policy, body);
  }

  syncAnalytics(body?: { contentItemId?: string; campaignId?: string; allowSandbox?: boolean }): Observable<SyncAnalyticsResult> {
    return this.post<SyncAnalyticsResult>(`${this.api.analytics}/sync`, body ?? {});
  }

  policy(): Observable<MarketingPolicy | null> {
    return this.get<MarketingPolicy | null>(this.api.policy);
  }

  savePolicy(body: Partial<MarketingPolicy>): Observable<MarketingPolicy> {
    return this.put<MarketingPolicy>(this.api.policy, body);
  }

  accounts(): Observable<ConnectedAccountsResponse> {
    return this.get<ConnectedAccountsResponse>(this.api.accounts);
  }

  performanceReport(campaignId?: string): Observable<PerformanceReport> {
    return this.get<PerformanceReport>(`${this.api.reports}/performance`, { campaignId });
  }
}
