import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { Router } from '@angular/router';
import { tap } from 'rxjs/operators';
import { User, AuthResponse, ProjectMember } from '../models/models';
import { API_BASE_URL } from '../config/api-config';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private apiUrl = `${API_BASE_URL}/auth`;
  private tokenKey = 'teampulse_token';
  private userKey = 'teampulse_user';
  private sessionKeyKey = 'teampulse_session_key';
  private sessionExpiryKey = 'teampulse_session_expiry';

  // 20 minutes inactivity timeout
  private readonly SESSION_TIMEOUT_MS = 20 * 60 * 1000;

  private currentUserSubject = new BehaviorSubject<User | null>(this.getStoredUser());
  currentUser$ = this.currentUserSubject.asObservable();

  private inactivityTimer: any = null;

  constructor(
    private http: HttpClient,
    private router: Router
  ) {
    // Listen for user activity to reset the inactivity timer
    this.setupInactivityListener();
    // Check session expiry on app load
    this.checkSessionExpiry();
  }

  // Register a new owner account
  signup(name: string, email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/signup`, { name, email, password })
      .pipe(tap((res) => this.setSession(res)));
  }

  // Login (owner or employee)
  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, { email, password })
      .pipe(tap((res) => this.setSession(res)));
  }

  // Get current user info
  getMe(): Observable<{ user: User }> {
    return this.http.get<{ user: User }>(`${this.apiUrl}/me`);
  }

  // Owner adds a member
  addMember(name: string, email: string, password: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/members`, { name, email, password });
  }

  // Owner gets all members
  getMembers(): Observable<ProjectMember[]> {
    return this.http.get<ProjectMember[]>(`${this.apiUrl}/members`);
  }

  // Owner removes a member
  removeMember(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/members/${id}`);
  }

  // Store token, session key and user in sessionStorage
  private setSession(authResult: AuthResponse): void {
    // Use sessionStorage so the session is cleared when browser closes
    sessionStorage.setItem(this.tokenKey, authResult.token);
    sessionStorage.setItem(this.userKey, JSON.stringify(authResult.user));
    sessionStorage.setItem(this.sessionKeyKey, authResult.sessionKey);

    // Store expiry timestamp (20 min from now)
    const expiry = Date.now() + this.SESSION_TIMEOUT_MS;
    sessionStorage.setItem(this.sessionExpiryKey, expiry.toString());

    this.currentUserSubject.next(authResult.user);
    this.resetInactivityTimer();
  }

  // Get stored user
  private getStoredUser(): User | null {
    const user = sessionStorage.getItem(this.userKey);
    return user ? JSON.parse(user) : null;
  }

  // Get token
  getToken(): string | null {
    return sessionStorage.getItem(this.tokenKey);
  }

  // Get session key
  getSessionKey(): string | null {
    return sessionStorage.getItem(this.sessionKeyKey);
  }

  // Get current user
  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  // Check if user is logged in AND session not expired
  isLoggedIn(): boolean {
    if (!this.getToken() || !this.getSessionKey()) {
      return false;
    }

    // Check if session has expired on the client side
    const expiry = sessionStorage.getItem(this.sessionExpiryKey);
    if (expiry && Date.now() > Number(expiry)) {
      // Session expired, clear it
      this.clearSession();
      return false;
    }

    return true;
  }

  // Check if user is owner
  isOwner(): boolean {
    const user = this.getCurrentUser();
    return user !== null && user.role === 'owner';
  }

  // Refresh the client-side session expiry to match the server's
  // rolling 20-minute session (called after every successful API call)
  refreshSessionExpiry(): void {
    if (!this.getToken()) return;
    const expiry = Date.now() + this.SESSION_TIMEOUT_MS;
    sessionStorage.setItem(this.sessionExpiryKey, expiry.toString());
    this.resetInactivityTimer();
  }

  // Handle a server-side session expiry (401 response):
  // clear the local session and redirect to the login page
  handleSessionExpired(): void {
    this.clearSession();
    this.router.navigate(['/login']);
  }

  // Logout - destroys server session and clears client session
  logout(): void {
    // Notify server to destroy session
    const sessionKey = this.getSessionKey();
    if (sessionKey) {
      this.http.post<any>(`${this.apiUrl}/logout`, {}).subscribe({
        next: () => {
          this.clearSession();
          this.router.navigate(['/login']);
        },
        error: () => {
          // Even if server call fails, clear local session
          this.clearSession();
          this.router.navigate(['/login']);
        }
      });
    } else {
      this.clearSession();
      this.router.navigate(['/login']);
    }
  }

  // Clear all session data
  private clearSession(): void {
    sessionStorage.removeItem(this.tokenKey);
    sessionStorage.removeItem(this.userKey);
    sessionStorage.removeItem(this.sessionKeyKey);
    sessionStorage.removeItem(this.sessionExpiryKey);
    this.currentUserSubject.next(null);
    this.stopInactivityTimer();
  }

  // Setup inactivity listener - logout after 20 min of no activity
  private setupInactivityListener(): void {
    const events = ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'];

    events.forEach(event => {
      window.addEventListener(event, () => this.resetInactivityTimer());
    });

    // Also reset on window focus (tab switch back)
    window.addEventListener('focus', () => {
      // Check if session expired while away
      this.checkSessionExpiry();
      this.resetInactivityTimer();
    });
  }

  // Reset the 20-min inactivity timer
  private resetInactivityTimer(): void {
    if (!this.isLoggedIn()) {
      return;
    }

    // Clear existing timer
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
    }

    // Set new timer for 20 min
    this.inactivityTimer = setTimeout(() => {
      // Session expired due to inactivity
      this.clearSession();
      this.router.navigate(['/login']);
    }, this.SESSION_TIMEOUT_MS);
  }

  // Check if session has expired
  private checkSessionExpiry(): void {
    const expiry = sessionStorage.getItem(this.sessionExpiryKey);
    if (expiry && Date.now() > Number(expiry)) {
      this.clearSession();
      this.router.navigate(['/login']);
    }
  }

  // Stop the inactivity timer
  private stopInactivityTimer(): void {
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
  }
}