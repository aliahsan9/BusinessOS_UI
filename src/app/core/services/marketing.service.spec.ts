import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { MarketingService } from './marketing.service';

describe('MarketingService', () => {
  let service: MarketingService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), MarketingService],
    });
    service = TestBed.inject(MarketingService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the persisted Marketing overview from the versioned API', () => {
    const response = {
      campaigns: 2,
      activeCampaigns: 1,
      contentDrafts: 3,
      contentInReview: 0,
      contentApproved: 1,
      contentScheduled: 1,
      contentPublished: 0,
      researchReports: 1,
      publishJobsPending: 1,
      analyticsSnapshots: null,
      hasBrandProfile: true,
      dataClassification: 'Persisted tenant records; external provider metrics unavailable.',
    };

    service.overview().subscribe((result) => {
      expect(result).toEqual(response);
      expect(result.analyticsSnapshots).toBeNull();
    });

    const request = http.expectOne(`${environment.apiUrl}/marketing/overview`);
    expect(request.request.method).toBe('GET');
    request.flush(response);
  });

  it('creates a persisted campaign using the Marketing campaign contract', () => {
    const body = { title: 'Launch', objective: 'Awareness' };
    service.createCampaign(body).subscribe((result) => {
      expect(result.title).toBe('Launch');
    });

    const request = http.expectOne(`${environment.apiUrl}/marketing/campaigns`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ id: 'campaign-1', ...body, status: 'Draft' });
  });

  it('uses the calendar reschedule workflow rather than editing a draft', () => {
    const runAtUtc = '2027-01-10T10:00:00.000Z';
    service.reschedule('content-1', runAtUtc).subscribe();

    const request = http.expectOne(`${environment.apiUrl}/marketing/calendar/reschedule`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ contentId: 'content-1', runAtUtc });
    request.flush({ contentItemId: 'content-1', runAtUtc, status: 'Pending', publishingAvailable: false });
  });

  it('cancels a pending schedule through the content workflow', () => {
    service.cancelSchedule('content-1').subscribe();

    const request = http.expectOne(`${environment.apiUrl}/marketing/content/content-1/cancel-schedule`);
    expect(request.request.method).toBe('POST');
    request.flush({ id: 'content-1', title: 'Draft', body: 'Copy', platform: 'General', contentType: 'Social', approvalStatus: 'Approved' });
  });
});
