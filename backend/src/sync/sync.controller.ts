import { Controller, Post, Body } from '@nestjs/common';
import { SyncService } from './sync.service';
import { SyncPayloadDto } from './dto/sync-payload.dto';

@Controller('sync')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post('push')
  async pushQueue(@Body() payload: SyncPayloadDto) {
    return this.syncService.processOfflineSync(payload);
  }
}
