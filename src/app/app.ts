
import { Component, ChangeDetectorRef, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize, Subscription, timeout } from 'rxjs';
import { isPlatformBrowser } from '@angular/common';
import { AuthService } from './auth.service';
import { ChatService } from './chat.service';
import { ChatSource } from './chat.models';
import { DocumentsComponent } from './documents.component';
import { HomeComponent } from './home.component';
import { SettingsComponent } from './settings.component';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  sources?: ChatSource[];
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, DocumentsComponent, HomeComponent, SettingsComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  authReady = false;
  authBusy = false;
  authError = '';
  email = '';
  password = '';
  question = '';
  loading = false;
  view: 'home' | 'chat' | 'documents' | 'settings' = 'home';
  sidebarOpen = false;
  private streamSubscription?: Subscription;

  messages: ChatMessage[] = [
    {
      role: 'assistant',
      text: "Hello! I'm your document assistant. Ask me about your files, and I'll include the sources behind my answer."
    }
  ];

  constructor(
    private chatService: ChatService,
    private cdr: ChangeDetectorRef,
    public authService: AuthService,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      this.authReady = true;
      return;
    }

    this.authService.restoreSession().subscribe(() => {
      this.authReady = true;
      this.cdr.detectChanges();
    });
  }

  login(): void {
    if (this.authBusy || !this.email.trim() || !this.password) return;
    this.authBusy = true;
    this.authError = '';
    this.authService.login(this.email.trim(), this.password).subscribe({
      next: () => {
        this.password = '';
        this.authBusy = false;
        this.cdr.detectChanges();
      },
      error: error => {
        this.authError = error instanceof Error ? error.message : 'Sign-in failed.';
        this.authBusy = false;
        this.cdr.detectChanges();
      }
    });
  }

  logout(): void {
    this.authService.logout().subscribe({
      next: () => this.cdr.detectChanges(),
      error: () => this.cdr.detectChanges()
    });
  }

  send(): void {
    const question = this.question.trim();

    if (!question || this.loading) {
      return;
    }

    this.messages = [
      ...this.messages,
      { role: 'user', text: question }
    ];

    this.question = '';
    this.loading = true;

    this.messages = [
      ...this.messages,
      { role: 'assistant', text: '' }
    ];
    const assistantIndex = this.messages.length - 1;

    this.streamSubscription = this.chatService.stream(question)
      .pipe(
        timeout(150000),
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
    .subscribe({
      next: event => {
        const assistant = this.messages[assistantIndex];

        switch (event.type) {
          case 'token':
            assistant.text += event.text ?? '';
            break;
          case 'sources':
            assistant.sources = event.sources ?? [];
            break;
          case 'done':
            this.loading = false;
            break;
          case 'error':
            assistant.text = event.error ?? 'The request failed.';
            this.loading = false;
            break;
        }

        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Chat request error:', error);
        const assistant = this.messages[assistantIndex];
        assistant.text = error instanceof Error
          ? error.message
          : 'The request failed or timed out. Please try again.';
        this.cdr.detectChanges();
      }
    });
  }

  cancel(): void {
    this.streamSubscription?.unsubscribe();
    this.streamSubscription = undefined;
    this.loading = false;
  }

  navigate(view: 'home' | 'chat' | 'documents' | 'settings'): void {
    this.view = view;
    this.sidebarOpen = false;
  }
}
