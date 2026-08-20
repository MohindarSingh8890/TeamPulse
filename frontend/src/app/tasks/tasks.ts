import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { TaskService } from '../services/task';
import { ProjectService } from '../services/project';
import { AuthService } from '../services/auth';
import { SocketService } from '../services/socket';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, CommonModule],
  templateUrl: './tasks.html',
  styleUrl: './tasks.css'
})
export class TasksComponent implements OnInit, OnDestroy {

  projects: any[] = [];
  tasks: any[] = [];
  members: any[] = [];
  taskForm: FormGroup;
  loading: boolean = false;
  loadingData: boolean = true;
  errorMessage: string = '';
  successMessage: string = '';
  isOwner: boolean = false;
  editingTaskId: number | null = null;

  // Kanban columns
  todoTasks: any[] = [];
  inProgressTasks: any[] = [];
  doneTasks: any[] = [];

  // Comments
  selectedTask: any = null;
  taskComments: any[] = [];
  commentText: string = '';
  commentsLoading: boolean = false;

  // Socket subscriptions
  private subscriptions: Subscription[] = [];

  constructor(
    private fb: FormBuilder,
    private taskService: TaskService,
    private projectService: ProjectService,
    private authService: AuthService,
    private socketService: SocketService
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
    if (this.isOwner) this.loadMembers();
    this.setupSocketListeners();
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.socketService.disconnect();
  }

  setupSocketListeners(): void {
    this.socketService.connect();

    // Task created
    this.subscriptions.push(
      this.socketService.taskCreated$.subscribe((task: any) => {
        if (!this.tasks.some(existingTask => existingTask.id === task.id)) {
          this.tasks.push(task);
        }
        this.updateKanban();
        this.successMessage = `New task "${task.title}" added in real-time!`;
        setTimeout(() => this.successMessage = '', 3000);
      })
    );

    // Task updated
    this.subscriptions.push(
      this.socketService.taskUpdated$.subscribe((updatedTask: any) => {
        const index = this.tasks.findIndex(t => t.id === updatedTask.id);
        if (index !== -1) {
          this.tasks[index] = { ...this.tasks[index], ...updatedTask };
          this.updateKanban();
        }
      })
    );

    // Task status changed
    this.subscriptions.push(
      this.socketService.taskStatusChanged$.subscribe((updatedTask: any) => {
        const index = this.tasks.findIndex(t => t.id === updatedTask.id);
        if (index !== -1) {
          this.tasks[index] = { ...this.tasks[index], ...updatedTask };
          this.updateKanban();
        }
      })
    );

    // Task deleted
    this.subscriptions.push(
      this.socketService.taskDeleted$.subscribe((data: any) => {
        this.tasks = this.tasks.filter(t => t.id !== data.id);
        this.updateKanban();
      })
    );

    // Comment added
    this.subscriptions.push(
      this.socketService.commentAdded$.subscribe((comment: any) => {
        if (this.selectedTask && comment.task_id === this.selectedTask.id) {
          if (!this.taskComments.some(existingComment => existingComment.id === comment.id)) {
            this.taskComments.push(comment);
          }
        }
      })
    );

    // Comment deleted
    this.subscriptions.push(
      this.socketService.commentDeleted$.subscribe((data: any) => {
        this.taskComments = this.taskComments.filter(c => c.id !== data.id);
      })
    );
  }

  loadProjects(): void {
    (this.isOwner ? this.projectService.getProjects() : this.projectService.getMyProjects()).subscribe({
      next: (data) => {
        this.projects = data;
        // Join all project rooms for real-time updates
        data.forEach((project: any) => this.socketService.joinProject(project.id));
      },
      error: (error) => {
        console.error('ERROR loading projects:', error);
      }
    });
  }

  loadTasks(): void {
    this.loadingData = true;
    (this.isOwner ? this.taskService.getTasks() : this.taskService.getMyTasks()).subscribe({
      next: (data) => {
        this.tasks = data;
        this.updateKanban();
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

  updateKanban(): void {
    this.todoTasks = this.tasks.filter(t => t.status === 'todo');
    this.inProgressTasks = this.tasks.filter(t => t.status === 'in progress');
    this.doneTasks = this.tasks.filter(t => t.status === 'done');
  }

  onSubmit(): void {
    if (this.taskForm.invalid) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const { title, description, projectId, assignedTo, status } = this.taskForm.value;

    const taskRequest = this.editingTaskId
      ? this.taskService.updateTask(this.editingTaskId, title, description, status, assignedTo ? Number(assignedTo) : null)
      : this.taskService.createTask(title, description, Number(projectId), status, assignedTo ? Number(assignedTo) : undefined);

    taskRequest.subscribe({
      next: (task) => {
        this.loading = false;
        this.successMessage = this.editingTaskId
          ? `Task "${task.title}" updated successfully.`
          : `Task created! AI analysis: ${task.category} / ${task.priority}`;
        this.editingTaskId = null;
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
    if (task.status === newStatus) return;
    this.taskService.updateTaskStatus(task.id, newStatus).subscribe({
      next: () => {
        task.status = newStatus;
        this.updateKanban();
      },
      error: (error) => {
        console.error('ERROR updating status:', error);
        this.errorMessage = error.error?.message || 'Failed to update status';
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

  // Comment methods
  openTaskComments(task: any): void {
    this.selectedTask = task;
    this.commentText = '';
    this.loadComments(task.id);
  }

  closeTaskComments(): void {
    this.selectedTask = null;
    this.taskComments = [];
  }

  loadComments(taskId: number): void {
    this.commentsLoading = true;
    this.taskService.getTaskComments(taskId).subscribe({
      next: (data) => {
        this.taskComments = data;
        this.commentsLoading = false;
      },
      error: (error) => {
        this.commentsLoading = false;
        console.error('ERROR loading comments:', error);
      }
    });
  }

  addComment(): void {
    if (!this.commentText.trim() || !this.selectedTask) return;

    this.taskService.addComment(this.selectedTask.id, this.commentText).subscribe({
      next: (comment) => {
        this.taskComments.push(comment);
        this.commentText = '';
      },
      error: (error) => {
        console.error('ERROR adding comment:', error);
        this.errorMessage = error.error?.message || 'Failed to add comment';
      }
    });
  }

  deleteComment(commentId: number): void {
    if (confirm('Delete this comment?')) {
      this.taskService.deleteComment(commentId).subscribe({
        next: () => {
          this.taskComments = this.taskComments.filter(c => c.id !== commentId);
        },
        error: (error) => {
          console.error('ERROR deleting comment:', error);
        }
      });
    }
  }

  editTask(task: any): void {
    this.editingTaskId = task.id;
    this.taskForm.patchValue({
      title: task.title,
      description: task.description || '',
      projectId: String(task.project_id),
      assignedTo: task.assigned_to ? String(task.assigned_to) : '',
      status: task.status
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelTaskEdit(): void {
    this.editingTaskId = null;
    this.taskForm.reset({ status: 'todo', projectId: '', assignedTo: '' });
  }

  canDeleteComment(comment: any): boolean {
    return this.isOwner || comment.user_id === this.authService.getCurrentUser()?.id;
  }

  getProjectName(projectId: number): string {
    const project = this.projects.find(p => p.id === projectId);
    return project ? project.name : 'Unknown Project';
  }

  getMemberName(userId: number): string {
    const member = this.members.find(m => m.id === userId);
    return member ? member.name : 'Unassigned';
  }

  getPriorityClass(priority: string): string {
    return priority ? `priority-${priority.toLowerCase()}` : '';
  }

  getCategoryClass(category: string): string {
    return category ? `category-${category.toLowerCase()}` : '';
  }
}
