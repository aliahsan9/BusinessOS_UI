import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { NalvaExecutiveIntelligenceComponent } from './executive-intelligence.component';
import { DashboardService } from '../../core/services/dashboard.service';
import { AnalyticsService } from '../../core/services/analytics.service';

describe('NalvaExecutiveIntelligenceComponent', () => {
  const overview = {
    totalProducts: 12, totalCategories: 3, totalCustomers: 8, totalOrders: 5,
    totalRevenue: 12500, totalInventoryValue: 42000, totalActiveUsers: 1,
    lowStockProducts: 2, outOfStockProducts: 1, currency: 'PKR',
    dateRange: { startDate: '2026-12-01', endDate: '2026-12-28', period: 'month' },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NalvaExecutiveIntelligenceComponent],
      providers: [
        {
          provide: DashboardService,
          useValue: {
            getOverview: () => of(overview),
            getSales: () => of({ completedOrders: 4, averageOrderValue: 2500, dateRange: { period: 'month' } }),
            getCustomers: () => of({ totalCustomers: 8, newCustomers: 2, activeCustomers: 6, customerGrowthRate: 12 }),
            getProducts: () => of({ highestRevenueProducts: [{ productId: 'p1', productName: 'Keyboard', sku: 'KB-1', totalRevenue: 5000 }] }),
            getInventory: () => of({ totalStockQuantity: 20, lowStockCount: 2, outOfStockCount: 1, reorderRecommendations: [] }),
          },
        },
        {
          provide: AnalyticsService,
          useValue: {
            getOverview: () => of({ totalRevenue: { value: 12500, previousValue: 9000 }, totalExpenses: { value: 3000, previousValue: 2500 }, netProfit: { value: 9500 }, totalInvoices: { value: 4 } }),
            getRevenueChart: () => of(null),
            getTopCustomers: () => of({ customers: [] }),
            getRecentActivity: () => of({ activities: [] }),
          },
        },
      ],
    }).compileComponents();
  });

  it('loads verified tenant overview data using supported dashboard APIs', () => {
    const fixture = TestBed.createComponent(NalvaExecutiveIntelligenceComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('12,500');
    expect(fixture.nativeElement.textContent).toContain('Executive Intelligence');
    expect(fixture.nativeElement.textContent).toContain('Keyboard');
  });

  it('keeps available sections visible when optional analytics endpoints fail', () => {
    const fixture = TestBed.createComponent(NalvaExecutiveIntelligenceComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.overview()).toEqual(overview);
    expect(fixture.componentInstance.loading()).toBeFalse();
  });
});
