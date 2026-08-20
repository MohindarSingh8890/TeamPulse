import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TaskService } from '../services/task';
import { ProjectService } from '../services/project';
import { AuthService } from '../services/auth';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './tasks.html',
  styleUrl: './tasks.css'
})
export class TasksComponent implements OnInit {

  projects: any[] = [];
  tasks: any[] = [];
  members: any[] = [];
  taskForm: FormGroup;
  loading: boolean = false;
  loadingData: boolean = true;
  errorMessage: string = '';
  successMessage: string = '';
  isOwner: boolean = false;

  constructor(
    private fb: FormBuilder,
    private taskService: TaskService,
    private projectService: ProjectService,
    private authService: AuthService
  ) {
    this.isOwner = this.authService.isOwner();
    this.taskForm = this.fb.group({
      title: ['', Validators.required],
      description: ['', Validators.required],
      projectId: ['', Validators.required],
      assignedTo: [''],
      status: ['todo']
    });
  }

  ngOnInit(): void {
    this.loadProjects();
    this.loadTasks();
    this.loadMembers();
  }

  loadProjects(): void {
    this.projectService.getProjects().subscribe({
      next: (data) => {
        this.projects = data;
      },
      error: (error) => {
        console.error('ERROR loading projects:', error);
      }
    });
  }

  loadTasks(): void {
    this.loadingData = true;
    this.taskService.getTasks().subscribe({
      next: (data) => {
        this.tasks = data;
        this.loadingData = false;
      },
      error: (error) => {
        this.loadingData = false;
        console.error('ERROR loading tasks:', error);
        this.errorMessage = error.error?.message || 'Failed to load tasks';
      }
    });
  }

  loadMembers(): void {
    if (!this.isOwner) return;
    this.authService.getMembers().subscribe({
      next: (data) => {
        this.members = data;
      },
      error: (error) => {
        console.error('ERROR loading members:', error);
      }
    });
  }

  onSubmit(): void {
    if (this.taskForm.invalid) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const { title, description, projectId, assignedTo } = this.taskForm.value;

    this.taskService.createTask(title, description, projectId, assignedTo || undefined).subscribe({
      next: () => {
        this.loading = false;
        this.successMessage = 'Task created successfully!';
        this.taskForm.reset({ status: 'todo' });
        this.loadTasks();
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Failed to create task';
      }
    });
  }

  updateTaskStatus(task: any, newStatus: string): void {
    this.taskService.updateTaskStatus(task.id, newStatus).subscribe({
      next: () => {
        task.status = newStatus;
      },
      error: (error) => {
        console.error('ERROR updating status:', error);
      }
    });
  }

  deleteTask(id: number): void {
    if (confirm('Are you sure you want to delete this task?')) {
      this.taskService.deleteTask(id).subscribe({
        next: () => {
          this.successMessage = 'Task deleted successfully!';
          this.loadTasks();
        },
        error: (error) => {
          this.errorMessage = error.error?.message || 'Failed to delete task';
        }
      });
    }
  }

  getProjectName(projectId: number): string {
    const project = this.projects.find(p => p.id === projectId);
    return project ? project.name : 'Unknown Project';
  }

  getMemberName(userId: number): string {
    const member = this.members.find(m => m.id === userId);
    return member ? member.name : 'Unassigned';
  }
}
