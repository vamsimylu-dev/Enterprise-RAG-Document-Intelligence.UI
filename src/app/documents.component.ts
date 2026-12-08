import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { finalize, Subscription } from 'rxjs';
import { DocumentItem } from './documents.models';
import { DocumentsService } from './documents.service';

@Component({
  selector: 'app-documents',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './documents.component.html',
  styleUrl: './documents.component.css'
})
export class DocumentsComponent implements OnInit {
  documents: DocumentItem[] = [];
  loading = true;
  uploadProgress = 0;
  error = '';
  private uploadSubscription?: Subscription;
  private statusSubscriptions = new Map<string, Subscription>();

  constructor(public documentsService: DocumentsService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void { this.refresh(); }

  refresh(): void {
    this.loading = true;
    this.error = '';
    this.documentsService.list().pipe(finalize(() => { this.loading = false; this.cdr.detectChanges(); }))
      .subscribe({ next: documents => { this.documents = documents; this.watchPending(documents); }, error: error => this.error = this.message(error) });
  }

  upload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) { this.error = 'Only PDF files can be uploaded.'; return; }
    this.error = '';
    this.uploadProgress = 0;
    this.uploadSubscription?.unsubscribe();
    this.uploadSubscription = this.documentsService.upload(file).subscribe({
      next: result => {
        this.uploadProgress = result.progress;
        if (result.document) { this.documents = [result.document, ...this.documents]; this.watchPending([result.document]); }
        this.cdr.detectChanges();
      },
      error: error => { this.error = this.message(error); this.uploadProgress = 0; this.cdr.detectChanges(); },
      complete: () => { this.uploadProgress = 0; this.refresh(); }
    });
  }

  confirmDelete(document: DocumentItem): void {
    if (!confirm(`Delete ${document.originalFileName}? This also removes its indexed vectors.`)) return;
    this.documentsService.delete(document.id).subscribe({ next: () => this.refresh(), error: error => { this.error = this.message(error); this.cdr.detectChanges(); } });
  }

  openFile(document: DocumentItem): void {
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      this.error = 'Allow pop-ups to view this document.';
      return;
    }
    tab.opener = null;
    this.documentsService.download(document.id).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        tab.location.href = url;
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: error => {
        tab.close();
        this.error = this.message(error);
        this.cdr.detectChanges();
      }
    });
  }

  downloadFile(document: DocumentItem): void {
    this.documentsService.download(document.id).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = window.document.createElement('a');
        link.href = url;
        link.download = document.originalFileName;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: error => { this.error = this.message(error); this.cdr.detectChanges(); }
    });
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private watchPending(documents: DocumentItem[]): void {
    for (const document of documents) {
      if ((document.status === 'Pending' || document.status === 'Processing') && !this.statusSubscriptions.has(document.id)) {
        const subscription = this.documentsService.waitForCompletion(document.id).subscribe({
          next: updated => { const index = this.documents.findIndex(item => item.id === updated.id); if (index >= 0) this.documents[index] = updated; this.cdr.detectChanges(); },
          complete: () => this.statusSubscriptions.delete(document.id)
        });
        this.statusSubscriptions.set(document.id, subscription);
      }
    }
  }

  private message(error: unknown): string { return error instanceof Error ? error.message : 'The request failed.'; }
}
