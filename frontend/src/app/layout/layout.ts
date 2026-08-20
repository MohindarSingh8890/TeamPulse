import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth';

@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './layout.html',
  styleUrl: './layout.css'
})
export class LayoutComponent {
  title = 'TeamPulse';

  constructor(private authService: AuthService) {}

  get currentUser(): any {
    return this.authService.getCurrentUser();
  }

  get isOwner(): boolean {
    return this.authService.isOwner();
  }

  logout(): void {
    this.authService.logout();
  }
}