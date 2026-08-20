import { Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout';
import { DashboardComponent } from './dashboard/dashboard';
import { ProjectsComponent } from './projects/projects';
import { TasksComponent } from './tasks/tasks';
import { EmployeeComponent } from './employee/employee';
import { LoginComponent } from './login/login';
import { SignupComponent } from './signup/signup';
import { AuthGuard } from './services/authGuard';
import { OwnerGuard } from './services/ownerGuard';

export const routes: Routes = [
  // Public routes (first page = login)
  { path: 'login', component: LoginComponent },
  { path: 'signup', component: SignupComponent },

  // Protected routes (require authentication)
  {
    path: '',
    component: LayoutComponent,
    canActivate: [AuthGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'projects', component: ProjectsComponent },
      { path: 'tasks', component: TasksComponent },
      // Employees page is owner-only
      { path: 'employees', component: EmployeeComponent, canActivate: [OwnerGuard] }
    ]
  },

  // Default redirect to login
  { path: '**', redirectTo: 'login' }
];