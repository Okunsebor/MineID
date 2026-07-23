import { Injectable, Logger } from '@nestjs/common';
import { SyncPayloadDto } from './dto/sync-payload.dto';
import { BatchesService } from '../batches/batches.service';

export interface SyncItemResult {
  localId: string;
  success: boolean;
  batchId?: string;
  error?: string;
}

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(private readonly batchesService: BatchesService) {}

  /**
   * Processes pushed offline queue records from mobile field devices.
   * Returns itemized pass/fail results so failed items remain safely queued in mobile Room DB.
   */
  async processOfflineSync(payload: SyncPayloadDto): Promise<{ processed: number; results: SyncItemResult[] }> {
    const results: SyncItemResult[] = [];

    for (const record of payload.records) {
      try {
        const batch = await this.batchesService.createBatch({
          minerId: record.minerId,
          mineralType: record.mineralType,
          estimatedWeightKg: record.estimatedWeightKg,
          gpsLat: record.gpsLat,
          gpsLng: record.gpsLng,
        });

        results.push({
          localId: record.localId,
          success: true,
          batchId: batch.batchId,
        });
      } catch (error) {
        this.logger.error(`Offline sync failed for local item ${record.localId}: ${error.message}`);
        // Non-negotiable: Return error details so record stays queued on device
        results.push({
          localId: record.localId,
          success: false,
          error: error.message,
        });
      }
    }

    return {
      processed: results.length,
      results,
    };
  }
}
