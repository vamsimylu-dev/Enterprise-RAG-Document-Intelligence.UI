import { ChangeDetectorRef, Component, EventEmitter, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DocumentItem } from './documents.models';
import { DocumentsService } from './documents.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  @Output() openChat = new EventEmitter<void>();
  @Output() openDocuments = new EventEmitter<void>();
  documents: DocumentItem[] = [];
  loading = true;
  error = '';

  constructor(private documentsService: DocumentsService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void { this.refresh(); }

  refresh(): void {
    this.loading = true;
    this.documentsService.list().subscribe({
      next: documents => { this.documents = documents; this.loading = false; this.cdr.detectChanges(); },
      error: error => { this.error = error instanceof Error ? error.message : 'Document statistics are unavailable.'; this.loading = false; this.cdr.detectChanges(); }
    });
  }

  get indexedCount(): number { return this.documents.filter(document => document.status === 'Indexed').length; }
  get processingCount(): number { return this.documents.filter(document => document.status === 'Pending' || document.status === 'Processing').length; }
  get failedCount(): number { return this.documents.filter(document => document.status === 'Failed').length; }
  get recentDocuments(): DocumentItem[] { return this.documents.slice(0, 5); }
  formatSize(bytes: number): string { return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`; }
}
