import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppSettings } from './settings.models';
import { SettingsService } from './settings.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css'
})
export class SettingsComponent implements OnInit {
  settings?: AppSettings;
  loading = true;
  error = '';

  constructor(private service: SettingsService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void { this.refresh(); }

  refresh(): void {
    this.loading = true;
    this.error = '';
    this.service.get().subscribe({
      next: settings => { this.settings = settings; this.loading = false; this.cdr.detectChanges(); },
      error: error => { this.error = error instanceof Error ? error.message : 'Settings are unavailable.'; this.loading = false; this.cdr.detectChanges(); }
    });
  }

  formatBytes(bytes: number): string { return `${(bytes / (1024 * 1024)).toFixed(0)} MB`; }
}
