import { Component, OnInit, AfterViewInit, ElementRef, ViewChild } from '@angular/core';
import { AuthService } from '../services/auth';
import { DashboardService, DashboardStats } from '../services/dashboard';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class DashboardComponent implements OnInit, AfterViewInit {

  @ViewChild('statusChart') statusChartRef!: ElementRef;
  @ViewChild('progressChart') progressChartRef!: ElementRef;

  constructor(
    private authService: AuthService,
    private dashboardService: DashboardService
  ) {}

  get currentUser(): any {
    return this.authService.getCurrentUser();
  }

  get isOwner(): boolean {
    return this.authService.isOwner();
  }

  stats: DashboardStats | null = null;
  loading: boolean = true;
  errorMessage: string = '';

  private statusChart: Chart | null = null;
  private progressChart: Chart | null = null;

  ngOnInit(): void {
    this.loadStats();
  }

  ngAfterViewInit(): void {
    // Charts will be created after stats load
  }

  loadStats(): void {
    this.loading = true;
    this.errorMessage = '';

    this.dashboardService.getStats().subscribe({
      next: (stats: DashboardStats) => {
        this.stats = stats;
        this.loading = false;
        setTimeout(() => this.createCharts(), 100);
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Failed to load dashboard statistics. Please try again.';
        console.error('ERROR loading dashboard stats:', error);
      }
    });
  }

  refresh(): void {
    this.loadStats();
  }

  createCharts(): void {
    if (!this.stats) return;

    // Destroy existing charts
    if (this.statusChart) this.statusChart.destroy();
    if (this.progressChart) this.progressChart.destroy();

    // Status distribution chart (Doughnut)
    if (this.statusChartRef) {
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

    // Progress chart (Bar)
    if (this.progressChartRef) {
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