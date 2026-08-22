import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { TaskService } from '../services/task';
import { ProjectService } from '../services/project';
import { AuthService } from '../services/auth';
import { SocketService } from '../services/socket';
import { CommentService } from '../services/comment';
import { Subscription } from 'rxjs';
import { Task, Project, ProjectMember, Comment } from '../models/models';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, CommonModule],
  templateUrl: './tasks.html',
  styleUrl: './tasks.css'
})
export class TasksComponent implements OnInit, OnDestroy {

  projects: Project[] = [];
  tasks: Task[] = [];
  members: ProjectMember[] = [];
  taskForm: FormGroup;
  loading: boolean = false;
  loadingData: boolean = true;
  errorMessage: string = '';
  successMessage: string = '';
  isOwner: boolean = false;
  editingTaskId: number | null = null;

  // Kanban columns
  todoTasks: Task[] = [];
  inProgressTasks: Task[] = [];
  doneTasks: Task[] = [];

  // Comments
  selectedTask: Task | null = null;
  taskComments: Comment[] = [];
  commentText: string = '';
  commentsLoading: boolean = false;

  // Socket subscriptions
  private subscriptions: Subscription[] = [];

  constructor(
    private fb: FormBuilder,
    private taskService: TaskService,
    private projectService: ProjectService,
    private authService: AuthService,
    private socketService: SocketService,
    private commentService: CommentService,
    // Required for zoneless change detection (Angular 22+): HTTP/socket/timer
    // callbacks run outside template events, so we must explicitly schedule CD.
    private cdr: ChangeDetectorRef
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
      this.socketService.taskCreated$.subscribe((task: Task) => {
        if (!this.tasks.some(existingTask => existingTask.id === task.id)) {
          this.tasks.push(task);
        }
        this.updateKanban();
        this.successMessage = `New task "${task.title}" added in real-time!`;
        this.cdr.markForCheck();
        setTimeout(() => {
          this.successMessage = '';
          this.cdr.markForCheck();
        }, 3000);
      })
    );

    // Task updated
    this.subscriptions.push(
      this.socketService.taskUpdated$.subscribe((updatedTask: Task) => {
        const index = this.tasks.findIndex(t => t.id === updatedTask.id);
        if (index !== -1) {
          this.tasks[index] = { ...this.tasks[index], ...updatedTask };
          this.updateKanban();
          this.cdr.markForCheck();
        }
      })
    );

    // Task status changed
    this.subscriptions.push(
      this.socketService.taskStatusChanged$.subscribe((updatedTask: Task) => {
        const index = this.tasks.findIndex(t => t.id === updatedTask.id);
        if (index !== -1) {
          this.tasks[index] = { ...this.tasks[index], ...updatedTask };
          this.updateKanban();
          this.cdr.markForCheck();
        }
      })
    );

    // Task deleted
    this.subscriptions.push(
      this.socketService.taskDeleted$.subscribe((data: { id: number }) => {
        this.tasks = this.tasks.filter(t => t.id !== data.id);
        this.updateKanban();
        this.cdr.markForCheck();
      })
    );

    // Comment added
    this.subscriptions.push(
      this.socketService.commentAdded$.subscribe((comment: Comment) => {
        if (this.selectedTask && comment.task_id === this.selectedTask.id) {
          if (!this.taskComments.some(existingComment => existingComment.id === comment.id)) {
            this.taskComments.push(comment);
            this.cdr.markForCheck();
          }
        }
      })
    );

    // Comment deleted
    this.subscriptions.push(
      this.socketService.commentDeleted$.subscribe((data: { id: number }) => {
        this.taskComments = this.taskComments.filter(c => c.id !== data.id);
        this.cdr.markForCheck();
      })
    );
  }

  loadProjects(): void {
    (this.isOwner ? this.projectService.getProjects() : this.projectService.getMyProjects()).subscribe({
      next: (data: Project[]) => {
        this.projects = data;
        // Join all project rooms for real-time updates
        data.forEach((project: Project) => this.socketService.joinProject(project.id));
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        console.error('ERROR loading projects:', error);
      }
    });
  }

  loadTasks(): void {
    this.loadingData = true;
    (this.isOwner ? this.taskService.getTasks() : this.taskService.getMyTasks()).subscribe({
      next: (data: Task[]) => {
        this.tasks = data;
        this.updateKanban();
        this.loadingData = false;
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        this.loadingData = false;
        console.error('ERROR loading tasks:', error);
        this.errorMessage = error.error?.message || 'Failed to load tasks';
        this.cdr.markForCheck();
      }
    });
  }

  loadMembers(): void {
    if (!this.isOwner) return;
    this.authService.getMembers().subscribe({
      next: (data: ProjectMember[]) => {
        this.members = data;
        this.cdr.markForCheck();
      },
      error: (error: any) => {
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
      next: (task: Task) => {
        this.loading = false;
        this.successMessage = this.editingTaskId
          ? `Task "${task.title}" updated successfully.`
          : `Task created! AI analysis: ${task.category} / ${task.priority}`;
        this.editingTaskId = null;
        this.taskForm.reset({ status: 'todo' });
        this.cdr.markForCheck();
        this.loadTasks();
      },
      error: (error: any) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Failed to create task';
        this.cdr.markForCheck();
      }
    });
  }

  updateTaskStatus(task: Task, newStatus: string): void {
    if (task.status === newStatus) return;
    this.taskService.updateTaskStatus(task.id, newStatus).subscribe({
      next: () => {
        task.status = newStatus as Task['status'];
        this.updateKanban();
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        console.error('ERROR updating status:', error);
        this.errorMessage = error.error?.message || 'Failed to update status';
        this.cdr.markForCheck();
      }
    });
  }

  deleteTask(id: number): void {
    if (confirm('Are you sure you want to delete this task?')) {
      this.taskService.deleteTask(id).subscribe({
        next: () => {
          this.successMessage = 'Task deleted successfully!';
          this.cdr.markForCheck();
          this.loadTasks();
        },
        error: (error: any) => {
          this.errorMessage = error.error?.message || 'Failed to delete task';
          this.cdr.markForCheck();
        }
      });
    }
  }

  // Comment methods
  openTaskComments(task: Task): void {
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
    this.commentService.getTaskComments(taskId).subscribe({
      next: (data: Comment[]) => {
        this.taskComments = data;
        this.commentsLoading = false;
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        this.commentsLoading = false;
        console.error('ERROR loading comments:', error);
        this.cdr.markForCheck();
      }
    });
  }

  addComment(): void {
    if (!this.commentText.trim() || !this.selectedTask) return;

    this.commentService.addComment(this.selectedTask.id, this.commentText).subscribe({
      next: (comment: Comment) => {
        this.taskComments.push(comment);
        this.commentText = '';
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        console.error('ERROR adding comment:', error);
        this.errorMessage = error.error?.message || 'Failed to add comment';
        this.cdr.markForCheck();
      }
    });
  }

  deleteComment(commentId: number): void {
    if (confirm('Delete this comment?')) {
      this.commentService.deleteComment(commentId).subscribe({
        next: () => {
          this.taskComments = this.taskComments.filter(c => c.id !== commentId);
          this.cdr.markForCheck();
        },
        error: (error: any) => {
          console.error('ERROR deleting comment:', error);
        }
      });
    }
  }

  editTask(task: Task): void {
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

  canDeleteComment(comment: Comment): boolean {
    const currentUser = this.authService.getCurrentUser();
    return this.isOwner || (currentUser !== null && comment.user_id === currentUser.id);
  }

  getProjectName(projectId: number): string {
    const project = this.projects.find(p => p.id === projectId);
    return project ? project.name : 'Unknown Project';
  }

  getMemberName(userId: number | null): string {
    if (!userId) return 'Unassigned';
    const member = this.members.find(m => m.id === userId);
    return member ? member.name : 'Unassigned';
  }

  getPriorityClass(priority: string | undefined): string {
    return priority ? `priority-${priority.toLowerCase()}` : '';
  }

  getCategoryClass(category: string | undefined): string {
    return category ? `category-${category.toLowerCase()}` : '';
  }
}