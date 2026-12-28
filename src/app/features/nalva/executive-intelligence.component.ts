import { DecimalPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { DashboardService } from '../../core/services/dashboard.service';
import { AnalyticsService } from '../../core/services/analytics.service';
import {
  AnalyticsOverviewResponse,
  AnalyticsRecentActivityResponse,
  AnalyticsTopCustomersResponse,
} from '../../core/models/analytics.model';
import {
  ChartDataResponse,
  CustomerAnalyticsDashboardResponse,
  DashboardOverviewResponse,
  InventoryAnalyticsDashboardResponse,
  ProductAnalyticsResponse,
  SalesAnalyticsResponse,
} from '../../core/models/dashboard.model';
import { AppChartComponent } from '../../shared/components/app-chart/app-chart.component';

@Component({
  selector: 'app-nalva-executive-intelligence',
  standalone: true,
  imports: [DecimalPipe, DatePipe, FormsModule, AppChartComponent],
  templateUrl: './executive-intelligence.component.html',
  styleUrls: ['./nalva.shared.scss', './executive-intelligence.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NalvaExecutiveIntelligenceComponent implements OnInit {
  private readonly dashboardApi = inject(DashboardService);
  private readonly analyticsApi = inject(AnalyticsService);

  readonly loading = signal(true);
  readonly period = signal('month');
  readonly overview = signal<DashboardOverviewResponse | null>(null);
  readonly sales = signal<SalesAnalyticsResponse | null>(null);
  readonly customers = signal<CustomerAnalyticsDashboardResponse | null>(null);
  readonly products = signal<ProductAnalyticsResponse | null>(null);
  readonly inventory = signal<InventoryAnalyticsDashboardResponse | null>(null);
  readonly analytics = signal<AnalyticsOverviewResponse | null>(null);
  readonly revenueChart = signal<ChartDataResponse | null>(null);
  readonly topCustomers = signal<AnalyticsTopCustomersResponse | null>(null);
  readonly recentActivity = signal<AnalyticsRecentActivityResponse | null>(null);
  readonly unavailableSections = signal<string[]>([]);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    const params = { period: this.period() };

    forkJoin({
      overview: this.dashboardApi.getOverview(params).pipe(catchError(() => of(null))),
      sales: this.dashboardApi.getSales(params).pipe(catchError(() => of(null))),
      customers: this.dashboardApi.getCustomers(params).pipe(catchError(() => of(null))),
      products: this.dashboardApi.getProducts(params).pipe(catchError(() => of(null))),
      inventory: this.dashboardApi.getInventory(params).pipe(catchError(() => of(null))),
      analytics: this.analyticsApi.getOverview(params).pipe(catchError(() => of(null))),
      revenueChart: this.analyticsApi.getRevenueChart(params).pipe(catchError(() => of(null))),
      topCustomers: this.analyticsApi.getTopCustomers({ ...params, top: 5 }).pipe(catchError(() => of(null))),
      recentActivity: this.analyticsApi.getRecentActivity({ ...params, limit: 8 }).pipe(catchError(() => of(null))),
    }).subscribe((result) => {
      this.overview.set(result.overview);
      this.sales.set(result.sales);
      this.customers.set(result.customers);
      this.products.set(result.products);
      this.inventory.set(result.inventory);
      this.analytics.set(result.analytics);
      this.revenueChart.set(result.revenueChart);
      this.topCustomers.set(result.topCustomers);
      this.recentActivity.set(result.recentActivity);

      const unavailable = [
        ['business overview', result.overview],
        ['sales', result.sales],
        ['customers', result.customers],
        ['products', result.products],
        ['inventory', result.inventory],
        ['financial analytics', result.analytics],
        ['revenue chart', result.revenueChart],
        ['top customers', result.topCustomers],
        ['recent activity', result.recentActivity],
      ].filter(([, value]) => value === null).map(([name]) => String(name));
      this.unavailableSections.set(unavailable);
      if (unavailable.length === 9) {
        this.error.set('No executive data could be loaded. Check your session and report permissions, then try again.');
      }
      this.loading.set(false);
    });
  }

  formatCurrency(value: number | null | undefined): string {
    if (value == null || !Number.isFinite(value)) return '—';
    return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
  }
}
