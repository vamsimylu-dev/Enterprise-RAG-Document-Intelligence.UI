import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from './api.config';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const anonymousAuthRoutes = [
    '/api/auth/login',
    '/api/auth/bootstrap',
    '/api/auth/refresh',
    '/api/auth/logout',
    '/api/auth/invitations/accept'
  ];
  if (!request.url.startsWith(API_BASE_URL) ||
      anonymousAuthRoutes.some(route => request.url.includes(route))) {
    return next(request);
  }

  const auth = inject(AuthService);
  return auth.getValidAccessToken().pipe(
    switchMap(token => next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))),
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !auth.currentAccessToken) {
        return throwError(() => error);
      }
      return auth.refresh().pipe(
        switchMap(response => next(request.clone({
          setHeaders: { Authorization: `Bearer ${response.accessToken}` }
        }))),
        catchError(() => throwError(() => error))
      );
    })
  );
};
