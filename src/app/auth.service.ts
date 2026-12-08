import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { API_BASE_URL } from './api.config';

export interface AuthResponse {
  accessToken: string;
  expiresInSeconds: number;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly url = `${API_BASE_URL}/api/auth`;
  private accessToken: string | null = null;
  private expiresAt = 0;
  private userEmail = '';
  private refreshRequest?: Observable<AuthResponse>;

  constructor(private readonly http: HttpClient) {}

  get isAuthenticated(): boolean {
    return this.accessToken !== null && this.expiresAt > Date.now();
  }

  get currentAccessToken(): string | null {
    return this.isAuthenticated ? this.accessToken : null;
  }

  get email(): string {
    return this.userEmail;
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.url}/login`, { email, password }, { withCredentials: true })
      .pipe(tap(response => this.store(response)));
  }

  restoreSession(): Observable<boolean> {
    return this.refresh().pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  getValidAccessToken(): Observable<string> {
    if (this.isAuthenticated && this.expiresAt - Date.now() > 30_000) {
      return of(this.accessToken!);
    }
    return this.refresh().pipe(map(response => response.accessToken));
  }

  refresh(): Observable<AuthResponse> {
    if (!this.refreshRequest) {
      this.refreshRequest = this.http.post<AuthResponse>(
        `${this.url}/refresh`,
        {},
        { withCredentials: true, headers: { 'X-Refresh-Request': '1' } }
      ).pipe(
        tap(response => this.store(response)),
        catchError(error => {
          this.clearAccessToken();
          return throwError(() => error);
        }),
        finalize(() => { this.refreshRequest = undefined; }),
        shareReplay(1)
      );
    }
    return this.refreshRequest;
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.url}/logout`, {}, { withCredentials: true }).pipe(
      catchError(error => throwError(() => error)),
      finalize(() => this.clearAccessToken())
    );
  }

  clearAccessToken(): void {
    this.accessToken = null;
    this.expiresAt = 0;
    this.userEmail = '';
  }

  private store(response: AuthResponse): void {
    this.accessToken = response.accessToken;
    this.expiresAt = Date.now() + response.expiresInSeconds * 1000;
    this.userEmail = response.email;
  }
}
