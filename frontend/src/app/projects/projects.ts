import { Component, OnInit } from '@angular/core';
import { FormsModule, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProjectService } from '../services/project';
import { AuthService } from '../services/auth';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule],
  templateUrl: './projects.html',
  styleUrl: './projects.css'
})
export class ProjectsComponent implements OnInit {

  projects: any[] = [];
  members: any[] = [];
  projectMembers: any[] = [];
  selectedProjectId: number | null = null;
  projectForm: FormGroup;
  loading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  isOwner: boolean = false;
  editingProjectId: number | null = null;

  // Bound to the member select dropdown via ngModel
  memberSelectValue: any = '';

  constructor(
    private fb: FormBuilder,
    private projectService: ProjectService,
    private authService: AuthService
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
      next: (data) => {
        this.projects = data;
      },
      error: (error) => {
        console.error('ERROR:', error);
        this.errorMessage = error.error?.message || 'Failed to load projects';
      }
    });
  }

  loadMembers(): void {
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
        this.loadProjects();
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Failed to create project';
      }
    });
  }

  selectProject(project: any): void {
    this.selectedProjectId = project.id;
    this.memberSelectValue = '';
    this.loadProjectMembers(project.id);
  }

  loadProjectMembers(projectId: number): void {
    this.projectService.getProjectMembers(projectId).subscribe({
      next: (data) => {
        this.projectMembers = data;
      },
      error: (error) => {
        console.error('ERROR:', error);
      }
    });
  }

  assignMember(projectId: number): void {
    const userId = parseInt(this.memberSelectValue, 10);
    if (!userId) return;
    this.projectService.assignMemberToProject(projectId, userId).subscribe({
      next: () => {
        this.successMessage = 'Member assigned to project!';
        this.memberSelectValue = '';
        this.loadProjectMembers(projectId);
      },
      error: (error) => {
        this.errorMessage = error.error?.message || 'Failed to assign member';
      }
    });
  }

  removeMemberFromProject(projectId: number, userId: number): void {
    if (confirm('Remove this member from the project?')) {
      this.projectService.removeMemberFromProject(projectId, userId).subscribe({
        next: () => {
          this.successMessage = 'Member removed from project.';
          this.loadProjectMembers(projectId);
        },
        error: (error) => {
          this.errorMessage = error.error?.message || 'Failed to remove member';
        }
      });
    }
  }

  editProject(project: any, event: Event): void {
    event.stopPropagation();
    this.editingProjectId = project.id;
    this.projectForm.patchValue({ name: project.name, description: project.description || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelProjectEdit(): void {
    this.editingProjectId = null;
    this.projectForm.reset();
  }

  deleteProject(project: any, event: Event): void {
    event.stopPropagation();
    if (!confirm(`Delete "${project.name}" and all of its tasks?`)) return;

    this.projectService.deleteProject(project.id).subscribe({
      next: () => {
        if (this.selectedProjectId === project.id) {
          this.selectedProjectId = null;
          this.projectMembers = [];
        }
        this.successMessage = 'Project deleted successfully.';
        this.loadProjects();
      },
      error: (error) => this.errorMessage = error.error?.message || 'Failed to delete project'
    });
  }

  /** Returns members NOT yet assigned to the selected project */
  getAvailableMembers(): any[] {
    if (!this.selectedProjectId) return this.members;
    const assignedIds = this.projectMembers.map(m => m.id);
    return this.members.filter(m => !assignedIds.includes(m.id));
  }
}
