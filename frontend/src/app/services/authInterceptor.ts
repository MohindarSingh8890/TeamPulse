import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent, HttpResponse } from '@angular/common/http';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { AuthService } from './auth';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  constructor(private authService: AuthService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = this.authService.getToken();
    const sessionKey = this.authService.getSessionKey();

    if (token && sessionKey) {
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
          'X-Session-Key': sessionKey
        }
      });
    }

    return next.handle(req).pipe(
      // Sync the client-side session expiry with the server's rolling
      // 20-minute session on every successful authenticated response,
      // so active users are not logged out mid-use.
      tap((event) => {
        if (event instanceof HttpResponse && token && sessionKey) {
          this.authService.refreshSessionExpiry();
        }
      }),
      // Global 401 handling: if the server says the session/token is
      // invalid or expired, clear the local session and go to login
      // instead of leaving pages stuck in loading/error states.
      catchError((error) => {
        if (error?.status === 401 && token && sessionKey) {
          // Skip the logout endpoint itself to avoid a redirect loop
          if (!req.url.includes('/api/auth/logout')) {
            this.authService.handleSessionExpired();
          }
        }
        return throwError(() => error);
      })
    );
  }
}