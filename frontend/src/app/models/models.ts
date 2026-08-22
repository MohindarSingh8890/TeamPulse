// =============================================
// TeamPulse TypeScript Models
// Shared interfaces for the frontend
// =============================================

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'owner' | 'employee';
  owner_id: number | null;
  created_at?: string;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  owner_id: number;
  created_at: string;
  member_count?: number;
  task_count?: number;
}

export interface ProjectMember {
  id: number;
  name: string;
  email: string;
  role: 'owner' | 'employee';
  owner_id?: number | null;
  created_at?: string;
}

export interface Employee {
  id: number;
  name: string;
  email: string;
  department?: string | null;
  position?: string | null;
  salary?: number | null;
  owner_id: number;
  created_at?: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  status: 'todo' | 'in progress' | 'done';
  project_id: number;
  assigned_to: number | null;
  created_by: number;
  created_at: string;
  category?: string;
  priority?: string;
  ai_summary?: string;
  project_name?: string;
  assigned_to_name?: string;
}

export interface Comment {
  id: number;
  task_id: number;
  user_id: number;
  content: string;
  created_at: string;
  user_name?: string;
}

export interface DashboardStats {
  totalProjects: number;
  totalTasks: number;
  totalPendingTasks: number;
  totalCompletedTasks: number;
  totalEmployees: number;
}

export interface AuthResponse {
  message: string;
  token: string;
  sessionKey: string;
  user: User;
}

export interface AIAnalysisResponse {
  category: string;
  priority: string;
  summary: string;
}
