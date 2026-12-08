import { HttpClient, HttpEventType, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, timer, throwError } from 'rxjs';
import { catchError, filter, map, switchMap, takeWhile } from 'rxjs/operators';
import { API_BASE_URL } from './api.config';
import { DocumentItem } from './documents.models';

export interface UploadUpdate {
  document?: DocumentItem;
  progress: number;
}

@Injectable({ providedIn: 'root' })
export class DocumentsService {
  private readonly url = `${API_BASE_URL}/api/documents`;

  constructor(private readonly http: HttpClient) {}

  list(): Observable<DocumentItem[]> {
    return this.http.get<DocumentItem[]>(this.url).pipe(
      catchError(error => throwError(() => this.errorMessage(error, 'The document list could not be loaded.')))
    );
  }

  upload(file: File): Observable<UploadUpdate> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<DocumentItem>(this.url, form, {
      observe: 'events',
      reportProgress: true
    }).pipe(
      filter(event => event.type === HttpEventType.UploadProgress || event.type === HttpEventType.Response),
      map(event => {
        if (event.type === HttpEventType.UploadProgress) {
          return {
            progress: event.total ? Math.round(event.loaded * 100 / event.total) : 0
          };
        }
        if (event instanceof HttpResponse) {
          if (!event.body) throw new Error('The server returned an empty upload response.');
          return { document: event.body, progress: 100 };
        }
        throw new Error('Unexpected upload event.');
      }),
      catchError(error => throwError(() => this.errorMessage(error, 'The PDF could not be uploaded.')))
    );
  }

  waitForCompletion(id: string): Observable<DocumentItem> {
    return timer(0, 1000).pipe(
      switchMap(() => this.http.get<DocumentItem>(`${this.url}/${id}`)),
      takeWhile(document => document.status === 'Pending' || document.status === 'Processing', true),
      catchError(error => throwError(() => this.errorMessage(error, 'Document status could not be loaded.')))
    );
  }

  download(id: string): Observable<Blob> {
    return this.http.get(`${this.url}/${id}/file`, { responseType: 'blob' }).pipe(
      catchError(error => throwError(() => this.errorMessage(error, 'The document could not be downloaded.')))
    );
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`).pipe(
      catchError(error => throwError(() => this.errorMessage(error, 'The document could not be deleted.')))
    );
  }

  private errorMessage(error: unknown, fallback: string): Error {
    if (error instanceof Error && error.message && !(error instanceof TypeError)) {
      const body = (error as Error & { error?: unknown }).error;
      if (typeof body === 'string') {
        try {
          const value = JSON.parse(body) as { message?: string; detail?: string };
          return new Error(value.message ?? value.detail ?? error.message);
        } catch {
          return new Error(body || error.message);
        }
      }
      if (typeof body === 'object' && body !== null) {
        const value = body as { message?: string; detail?: string };
        return new Error(value.message ?? value.detail ?? error.message);
      }
      return error;
    }
    return new Error(fallback);
  }
}
