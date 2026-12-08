import { Component, OnInit, OnDestroy, AfterViewInit, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { AuthService } from '../services/auth';
import { DashboardService } from '../services/dashboard';
import { DashboardStats, User } from '../models/models';
import type { Chart as ChartInstance } from 'chart.js';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {

  @ViewChild('statusChart') statusChartRef!: ElementRef;
  @ViewChild('progressChart') progressChartRef!: ElementRef;

  constructor(
    private authService: AuthService,
    private dashboardService: DashboardService,
    // Required for zoneless change detection (Angular 22+): HTTP callbacks
    // run outside template events, so we must explicitly schedule a CD pass.
    private cdr: ChangeDetectorRef
  ) {}

  get currentUser(): User | null {
    return this.authService.getCurrentUser();
  }

  get isOwner(): boolean {
    return this.authService.isOwner();
  }

  stats: DashboardStats | null = null;
  loading: boolean = true;
  errorMessage: string = '';

  private statusChart: ChartInstance | null = null;
  private progressChart: ChartInstance | null = null;
  private chartsRegistered = false;
  private destroyed = false;
  private chartTimer: ReturnType<typeof setTimeout> | null = null;
  private chartGeneration = 0;

  ngOnInit(): void {
    this.loadStats();
  }

  ngAfterViewInit(): void {
    // Charts will be created after stats load
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.chartGeneration++;
    if (this.chartTimer) {
      clearTimeout(this.chartTimer);
      this.chartTimer = null;
    }

    // Destroy charts to prevent memory leaks when navigating away
    if (this.statusChart) {
      this.statusChart.destroy();
      this.statusChart = null;
    }
    if (this.progressChart) {
      this.progressChart.destroy();
      this.progressChart = null;
    }
  }

  loadStats(): void {
    this.loading = true;
    this.errorMessage = '';

    this.dashboardService.getStats().subscribe({
      next: (stats: DashboardStats) => {
        this.stats = stats;
        this.loading = false;
        // Notify the zoneless scheduler so the UI reflects the new data
        this.cdr.markForCheck();
        this.chartTimer = setTimeout(() => {
          this.chartTimer = null;
          void this.createCharts();
        }, 100);
      },
      error: (error: any) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Failed to load dashboard statistics. Please try again.';
        console.error('ERROR loading dashboard stats:', error);
        this.cdr.markForCheck();
      }
    });
  }

  refresh(): void {
    this.loadStats();
  }

  async createCharts(): Promise<void> {
    if (!this.stats) return;

    const generation = ++this.chartGeneration;
    let chartLibrary: typeof import('chart.js');
    try {
      chartLibrary = await import('chart.js');
    } catch (error) {
      if (this.destroyed) return;
      console.error('ERROR loading dashboard charts:', error);
      this.errorMessage = 'Dashboard charts could not be loaded. Please try refreshing.';
      this.cdr.markForCheck();
      return;
    }

    if (this.destroyed || generation !== this.chartGeneration || !this.stats) return;

    const { Chart, registerables } = chartLibrary;
    if (!this.chartsRegistered) {
      Chart.register(...registerables);
      this.chartsRegistered = true;
    }

    // Destroy existing charts (prevents duplicate charts on refresh)
    if (this.statusChart) {
      this.statusChart.destroy();
      this.statusChart = null;
    }
    if (this.progressChart) {
      this.progressChart.destroy();
      this.progressChart = null;
    }

    const hasData =
      this.stats.totalTasks > 0 ||
      this.stats.totalProjects > 0 ||
      this.stats.totalEmployees > 0;

    // Status distribution chart (Doughnut) — only render if there is data
    if (this.statusChartRef && hasData) {
      this.statusChart = new Chart(this.statusChartRef.nativeElement, {
        type: 'doughnut',
        data: {
          labels: ['Completed', 'Pending'],
          datasets: [{
            data: [this.stats.totalCompletedTasks, this.stats.totalPendingTasks],
            backgroundColor: ['#27ae60', '#e67e22'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom' }
          }
        }
      });
    }

    // Progress chart (Bar) — only render if there is data
    if (this.progressChartRef && hasData) {
      this.progressChart = new Chart(this.progressChartRef.nativeElement, {
        type: 'bar',
        data: {
          labels: ['Projects', 'Tasks', 'Completed', 'Pending', 'Employees'],
          datasets: [{
            label: 'Count',
            data: [
              this.stats.totalProjects,
              this.stats.totalTasks,
              this.stats.totalCompletedTasks,
              this.stats.totalPendingTasks,
              this.stats.totalEmployees
            ],
            backgroundColor: ['#3498db', '#9b59b6', '#27ae60', '#e67e22', '#e74c3c'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1 } }
          }
        }
      });
    }
  }
}