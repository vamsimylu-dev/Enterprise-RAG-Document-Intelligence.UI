import { Injectable } from '@angular/core';
import { Observable, Subscriber } from 'rxjs';
import { API_BASE_URL } from './api.config';
import { ChatSource } from './chat.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly streamUrl = `${API_BASE_URL}/api/chat/stream`;

  constructor(private readonly authService: AuthService) {}

  stream(question: string): Observable<StreamEvent> {
    return new Observable<StreamEvent>(subscriber => {
      const controller = new AbortController();
      const tokenSubscription = this.authService.getValidAccessToken().subscribe({
        next: token => {
          void this.readStream(question, token, controller, subscriber);
        },
        error: error => subscriber.error(error)
      });

      return () => {
        tokenSubscription.unsubscribe();
        controller.abort();
      };
    });
  }

  private async readStream(
    question: string,
    token: string,
    controller: AbortController,
    subscriber: Subscriber<StreamEvent>
  ): Promise<void> {
    try {
      const response = await fetch(this.streamUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ question }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        throw new Error(`Request failed with status ${response.status}`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const dispatchEvent = (rawEvent: string): void => {
        const data = rawEvent
          .split('\n')
          .filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).replace(/^ /, ''))
          .join('\n');

        if (data) subscriber.next(parseStreamEvent(data));
      };

      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });

        buffer = buffer.replace(/\r\n/g, '\n');
        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          dispatchEvent(buffer.slice(0, boundary));
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf('\n\n');
        }

        if (done) {
          if (buffer.trim()) dispatchEvent(buffer);
          break;
        }
      }
      subscriber.complete();
    } catch (error) {
      subscriber.error(error);
    }
  }
}

function parseStreamEvent(json: string): StreamEvent {
  const parsed: unknown = JSON.parse(json);
  if (!isRecord(parsed)) {
    throw new Error('Invalid chat stream event.');
  }

  const type = getProperty(parsed, 'type');
  if (typeof type !== 'string') {
    throw new Error('Chat stream event is missing its type.');
  }

  const normalizedType = type.toLowerCase();
  if (!['connected', 'token', 'sources', 'done', 'error'].includes(normalizedType)) {
    throw new Error(`Unknown chat stream event type: ${type}`);
  }

  const text = getProperty(parsed, 'text');
  const sources = getProperty(parsed, 'sources');
  const error = getProperty(parsed, 'error');

  return {
    type: normalizedType as StreamEvent['type'],
    text: typeof text === 'string' ? text : undefined,
    sources: Array.isArray(sources)
      ? sources.map(parseSource).filter((source): source is ChatSource => source !== undefined)
      : undefined,
    error: typeof error === 'string' ? error : undefined,
  };
}

function parseSource(source: unknown): ChatSource | undefined {
  if (!isRecord(source)) return undefined;

  const document = getProperty(source, 'document');
  const pageNumber = getProperty(source, 'pageNumber');
  const similarity = getProperty(source, 'similarity');

  if (
    typeof document !== 'string' ||
    typeof pageNumber !== 'number' ||
    typeof similarity !== 'number'
  ) {
    return undefined;
  }

  return { document, pageNumber, similarity };
}

function getProperty(record: Record<string, unknown>, name: string): unknown {
  const key = Object.keys(record).find(property => property.toLowerCase() === name);
  return key === undefined ? undefined : record[key];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface StreamEvent {
  type: 'connected' | 'token' | 'sources' | 'done' | 'error';
  text?: string;
  sources?: ChatSource[];
  error?: string;
}
