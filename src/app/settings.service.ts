import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from './api.config';
import { AppSettings } from './settings.models';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly url = `${API_BASE_URL}/api/settings`;

  constructor(private readonly http: HttpClient) {}

  get(): Observable<AppSettings> {
    return this.http.get<AppSettings>(this.url);
  }
}
