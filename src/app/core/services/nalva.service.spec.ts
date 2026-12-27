import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NalvaService } from './nalva.service';

describe('NalvaService workforce board contract', () => {
  let service: NalvaService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), NalvaService],
    });
    service = TestBed.inject(NalvaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads the board from the versioned Nalva workforce endpoint', () => {
    const expected = {
      overview: {},
      agents: [],
      activeWorkflows: [],
      recentWorkflows: [],
      failedOrBlockedTasks: [],
      pendingApprovals: [],
      recentExecutions: [],
      collaborationWorkflows: [],
      estimatedCostUsdThisMonth: 0,
      costIsEstimate: true,
    };

    service.workforceBoard().subscribe((board) => expect(board).toEqual(expected));

    const request = httpMock.expectOne((req) => req.url.endsWith('/api/v1/nalva/workforce/board'));
    expect(request.request.method).toBe('GET');
    request.flush(expected);
  });
});
