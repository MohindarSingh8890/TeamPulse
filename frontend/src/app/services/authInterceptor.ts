import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';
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

    return next.handle(req);
  }
}