import { Component, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth';
import { AnimatedSceneComponent, CharacterState } from '../animated-scene/animated-scene';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AnimatedSceneComponent],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class LoginComponent implements OnDestroy {

  loginForm: FormGroup;
  errorMessage: string = '';
  loading: boolean = false;

  /** Current animation state for the character scene. */
  sceneState: CharacterState = 'IDLE';
  /** True while the user is typing in the email field. */
  typing: boolean = false;
  /** Whether the password is currently visible. */
  passwordVisible: boolean = false;

  private errorResetTimer: any = null;
  private typingResetTimer: any = null;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    // Required for zoneless change detection (Angular 22+): HTTP/timer
    // callbacks run outside template events, so we must explicitly schedule CD.
    private cdr: ChangeDetectorRef
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  /** Email field gained focus. */
  onEmailFocus(): void {
    this.clearErrorState();
    this.setSceneState('EMAIL_FOCUS');
  }

  /** Email field lost focus. */
  onEmailBlur(): void {
    this.typing = false;
    if (this.sceneState === 'EMAIL_FOCUS' || this.sceneState === 'EMAIL_TYPING') {
      this.setSceneState('IDLE');
    }
  }

  /** User is typing in the email field. */
  onEmailInput(): void {
    this.typing = this.loginForm.get('email')?.value?.length > 0;
    if (!this.typing) {
      this.setSceneState('EMAIL_FOCUS');
      return;
    }
    this.setSceneState('EMAIL_TYPING');
    if (this.typingResetTimer) clearTimeout(this.typingResetTimer);
    this.typingResetTimer = setTimeout(() => {
      if (this.sceneState === 'EMAIL_TYPING') this.setSceneState('EMAIL_FOCUS');
      this.cdr.markForCheck();
    }, 900);
  }

  /** Password field gained focus. */
  onPasswordFocus(): void {
    this.clearErrorState();
    this.setSceneState(this.passwordVisible ? 'PASSWORD_VISIBLE' : 'PASSWORD_FOCUS');
  }

  /** Password field lost focus. */
  onPasswordBlur(): void {
    if (!this.passwordVisible && this.sceneState === 'PASSWORD_FOCUS') {
      this.setSceneState('IDLE');
    }
  }

  /** Toggle password visibility. */
  keepPasswordFocus(event: MouseEvent): void {
    // Do not blur the password field before changing its visibility. This keeps
    // the input, icon, and character state in one predictable interaction flow.
    event.preventDefault();
  }

  togglePasswordVisibility(): void {
    this.passwordVisible = !this.passwordVisible;
    this.setSceneState(this.passwordVisible ? 'PASSWORD_VISIBLE' : 'PASSWORD_FOCUS');
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const { email, password } = this.loginForm.value;

    this.authService.login(email, password).subscribe({
      next: (res) => {
        this.loading = false;
        this.setSceneState('LOGIN_SUCCESS');
        this.cdr.markForCheck();
        // Give the celebration a moment before navigating
        setTimeout(() => {
          this.router.navigate(['/dashboard']);
        }, 900);
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Login failed. Please try again.';
        this.setSceneState('LOGIN_ERROR');
        this.cdr.markForCheck();
        // Return to idle after the reaction plays
        this.errorResetTimer = setTimeout(() => {
          this.setSceneState('IDLE');
          this.cdr.markForCheck();
        }, 2600);
      }
    });
  }

  private clearErrorState(): void {
    if (this.errorResetTimer) {
      clearTimeout(this.errorResetTimer);
      this.errorResetTimer = null;
    }
  }

  private setSceneState(state: CharacterState): void {
    this.sceneState = state;
  }

  ngOnDestroy(): void {
    if (this.errorResetTimer) clearTimeout(this.errorResetTimer);
    if (this.typingResetTimer) clearTimeout(this.typingResetTimer);
  }
}
