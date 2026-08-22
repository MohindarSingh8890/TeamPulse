import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../services/auth';
import { ProjectMember } from '../models/models';

@Component({
  selector: 'app-employee',
  imports: [ReactiveFormsModule],
  templateUrl: './employee.html',
  styleUrl: './employee.css'
})
export class EmployeeComponent implements OnInit {

  members: ProjectMember[] = [];
  memberForm: FormGroup;
  errorMessage: string = '';
  successMessage: string = '';
  loading: boolean = false;
  passwordVisible: boolean = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    // Required for zoneless change detection (Angular 22+): HTTP callbacks
    // run outside template events, so we must explicitly schedule a CD pass.
    private cdr: ChangeDetectorRef
  ) {
    this.memberForm = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  ngOnInit(): void {
    this.loadMembers();
  }

  loadMembers(): void {
    this.authService.getMembers().subscribe({
      next: (data: ProjectMember[]) => {
        this.members = data;
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        console.error('ERROR:', error);
        this.errorMessage = error.error?.message || 'Failed to load members';
        this.cdr.markForCheck();
      }
    });
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
  }

  onSubmit(): void {
    if (this.memberForm.invalid) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const { name, email, password } = this.memberForm.value;

    this.authService.addMember(name, email, password).subscribe({
      next: () => {
        this.loading = false;
        this.successMessage = 'Member added successfully!';
        this.memberForm.reset();
        this.cdr.markForCheck();
        this.loadMembers();
      },
      error: (error: any) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Failed to add member';
        this.cdr.markForCheck();
      }
    });
  }

  removeMember(id: number): void {
    if (confirm('Are you sure you want to remove this member?')) {
      this.authService.removeMember(id).subscribe({
        next: () => {
          this.successMessage = 'Member removed successfully!';
          this.cdr.markForCheck();
          this.loadMembers();
        },
        error: (error: any) => {
          this.errorMessage = error.error?.message || 'Failed to remove member';
          this.cdr.markForCheck();
        }
      });
    }
  }
}