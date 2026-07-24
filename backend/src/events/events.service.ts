import { Injectable, Logger, MessageEvent } from '@nestjs/common';
import { Subject, Observable } from 'rxjs';

export interface BatchEventData {
  eventType: 'BATCH_CREATED' | 'BATCH_VERIFIED' | 'BATCH_FLAGGED' | 'BATCH_REJECTED' | 'CERTIFICATE_ISSUED';
  batchId: string;
  minerId?: string;
  mineralType?: string;
  weightKg?: number;
  status: string;
  buyingCentreId?: string;
  flagReason?: string;
  fabricTxId?: string;
  timestamp: string;
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);
  private readonly eventSubject = new Subject<MessageEvent>();

  /**
   * Broadcasts a real-time event to all subscribed regulator dashboard clients.
   * READ/BROADCAST ONLY — Does not write to any store.
   */
  broadcastEvent(data: BatchEventData): void {
    const messageEvent: MessageEvent = {
      data: JSON.stringify(data),
      id: `${data.eventType}_${data.batchId}_${Date.now()}`,
      type: data.eventType,
    };

    this.logger.log(`[EventsService] Broadcasting event '${data.eventType}' for batch '${data.batchId}'`);
    this.eventSubject.next(messageEvent);
  }

  /**
   * Returns an RxJS Observable stream for NestJS Server-Sent Events (@Sse).
   */
  getEventStream(): Observable<MessageEvent> {
    return this.eventSubject.asObservable();
  }
}
