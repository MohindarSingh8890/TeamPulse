import { Component, OnInit, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { FormsModule, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProjectService } from '../services/project';
import { AuthService } from '../services/auth';
import { Project, ProjectMember } from '../models/models';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule],
  templateUrl: './projects.html',
  styleUrl: './projects.css'
})
export class ProjectsComponent implements OnInit {

  projects: Project[] = [];
  members: ProjectMember[] = [];
  projectMembers: ProjectMember[] = [];
  selectedProject: Project | null = null;
  selectedProjectId: number | null = null;
  projectForm: FormGroup;
  loading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  isOwner: boolean = false;
  editingProjectId: number | null = null;

  // Bound to the member select dropdown via ngModel
  memberSelectValue: any = '';

  @ViewChild('projectDialog') private projectDialog!: ElementRef<HTMLDialogElement>;

  constructor(
    private fb: FormBuilder,
    private projectService: ProjectService,
    private authService: AuthService,
    // Required for zoneless change detection (Angular 22+): HTTP callbacks
    // run outside template events, so we must explicitly schedule a CD pass.
    private cdr: ChangeDetectorRef
  ) {
    this.isOwner = this.authService.isOwner();
    this.projectForm = this.fb.group({
      name: ['', Validators.required],
      description: ['']
    });
  }

  ngOnInit(): void {
    this.loadProjects();
    if (this.isOwner) {
      this.loadMembers();
    }
  }

  loadProjects(): void {
    (this.isOwner ? this.projectService.getProjects() : this.projectService.getMyProjects()).subscribe({
      next: (data: Project[]) => {
        this.projects = data;
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        console.error('ERROR:', error);
        this.errorMessage = error.error?.message || 'Failed to load projects';
        this.cdr.markForCheck();
      }
    });
  }

  loadMembers(): void {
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

  onSubmit(): void {
    if (this.projectForm.invalid) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const { name, description } = this.projectForm.value;

    const projectRequest = this.editingProjectId
      ? this.projectService.updateProject(this.editingProjectId, name, description)
      : this.projectService.createProject(name, description);

    projectRequest.subscribe({
      next: () => {
        this.loading = false;
        this.successMessage = this.editingProjectId ? 'Project updated successfully!' : 'Project created successfully!';
        this.editingProjectId = null;
        this.projectForm.reset();
        this.cdr.markForCheck();
        this.loadProjects();
      },
      error: (error: any) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Failed to create project';
        this.cdr.markForCheck();
      }
    });
  }

  selectProject(project: Project): void {
    this.selectedProject = project;
    this.selectedProjectId = project.id;
    this.memberSelectValue = '';
    this.projectMembers = [];
    this.errorMessage = '';
    this.successMessage = '';
    this.projectDialog.nativeElement.showModal();
    if (this.isOwner) {
      this.loadProjectMembers(project.id);
    }
  }

  closeProjectDetails(): void {
    this.projectDialog.nativeElement.close();
  }

  onProjectDialogClick(event: MouseEvent): void {
    if (event.target === this.projectDialog.nativeElement) {
      this.closeProjectDetails();
    }
  }

  onProjectDialogClosed(): void {
    this.selectedProject = null;
    this.selectedProjectId = null;
    this.projectMembers = [];
  }

  loadProjectMembers(projectId: number): void {
    this.projectService.getProjectMembers(projectId).subscribe({
      next: (data: ProjectMember[]) => {
        if (this.selectedProjectId === projectId) {
          this.projectMembers = data;
        }
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        if (this.selectedProjectId === projectId) {
          this.errorMessage = error.error?.message || 'Failed to load project members';
          this.cdr.markForCheck();
        }
      }
    });
  }

  assignMember(projectId: number): void {
    const userId = parseInt(this.memberSelectValue, 10);
    if (!userId) return;
    this.errorMessage = '';
    this.successMessage = '';
    this.projectService.assignMemberToProject(projectId, userId).subscribe({
      next: () => {
        this.successMessage = 'Member assigned to project!';
        this.memberSelectValue = '';
        this.cdr.markForCheck();
        this.loadProjectMembers(projectId);
      },
      error: (error: any) => {
        this.errorMessage = error.error?.message || 'Failed to assign member';
        this.cdr.markForCheck();
      }
    });
  }

  removeMemberFromProject(projectId: number, userId: number): void {
    if (confirm('Remove this member from the project?')) {
      this.errorMessage = '';
      this.successMessage = '';
      this.projectService.removeMemberFromProject(projectId, userId).subscribe({
        next: () => {
          this.successMessage = 'Member removed from project.';
          this.cdr.markForCheck();
          this.loadProjectMembers(projectId);
        },
        error: (error: any) => {
          this.errorMessage = error.error?.message || 'Failed to remove member';
          this.cdr.markForCheck();
        }
      });
    }
  }

  editProject(project: Project, event: Event): void {
    event.stopPropagation();
    this.editingProjectId = project.id;
    this.projectForm.patchValue({ name: project.name, description: project.description || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelProjectEdit(): void {
    this.editingProjectId = null;
    this.projectForm.reset();
  }

  deleteProject(project: Project, event: Event): void {
    event.stopPropagation();
    if (!confirm(`Delete "${project.name}" and all of its tasks?`)) return;

    this.projectService.deleteProject(project.id).subscribe({
        next: () => {
          if (this.selectedProjectId === project.id) {
            this.selectedProjectId = null;
            this.projectMembers = [];
          }
          this.successMessage = 'Project deleted successfully.';
          this.cdr.markForCheck();
          this.loadProjects();
        },
        error: (error: any) => {
          this.errorMessage = error.error?.message || 'Failed to delete project';
          this.cdr.markForCheck();
        }
    });
  }

  /** Returns members NOT yet assigned to the selected project */
  getAvailableMembers(): ProjectMember[] {
    if (!this.selectedProjectId) return this.members;
    const assignedIds = this.projectMembers.map(m => m.id);
    return this.members.filter(m => !assignedIds.includes(m.id));
  }
}