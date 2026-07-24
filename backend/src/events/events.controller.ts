import { Controller, Sse, MessageEvent, Get } from '@nestjs/common';
import { Observable } from 'rxjs';
import { EventsService } from './events.service';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  /**
   * Server-Sent Events (SSE) endpoint for real-time regulator dashboard event feed.
   * Route: GET /api/v1/events/feed
   *
   * READ/BROADCAST ONLY — Does not mutate database or ledger state.
   */
  @Sse('feed')
  getFeed(): Observable<MessageEvent> {
    return this.eventsService.getEventStream();
  }

  @Get('status')
  getStatus() {
    return {
      service: 'MineID Real-time Regulator Event Feed',
      status: 'UP',
      protocol: 'Server-Sent Events (SSE)',
      endpoint: '/api/v1/events/feed',
    };
  }
}
