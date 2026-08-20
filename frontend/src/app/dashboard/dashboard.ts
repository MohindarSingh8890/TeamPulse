import { Component, OnInit } from '@angular/core';
import { AuthService } from '../services/auth';
import { DashboardService, DashboardStats } from '../services/dashboard';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class DashboardComponent implements OnInit {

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

  // Dynamic stats fetched from the backend on every load
  stats: DashboardStats | null = null;
  loading: boolean = true;
  errorMessage: string = '';

  ngOnInit(): void {
    this.loadStats();
  }

  /**
   * Fetch real dashboard statistics from the backend.
   * All card values are populated from the server — nothing is hardcoded.
   */
  loadStats(): void {
    this.loading = true;
    this.errorMessage = '';

    this.dashboardService.getStats().subscribe({
      next: (stats: DashboardStats) => {
        this.stats = stats;
        this.loading = false;
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Failed to load dashboard statistics. Please try again.';
        console.error('ERROR loading dashboard stats:', error);
      }
    });
  }

  /**
   * Manual refresh — re-fetches all stats from the backend.
   */
  refresh(): void {
    this.loadStats();
  }
}
