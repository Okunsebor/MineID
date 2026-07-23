import { IsArray, ValidateNested, IsString, IsNotEmpty, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class QueuedBatchSyncDto {
  @IsString()
  @IsNotEmpty()
  localId: string; // SQLite queue ID on mobile

  @IsString()
  @IsNotEmpty()
  minerId: string;

  @IsString()
  @IsNotEmpty()
  mineralType: string;

  @IsNumber()
  @Min(0.01)
  estimatedWeightKg: number;

  @IsNumber()
  gpsLat: number;

  @IsNumber()
  gpsLng: number;

  @IsString()
  capturedAt: string;
}

export class SyncPayloadDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QueuedBatchSyncDto)
  records: QueuedBatchSyncDto[];
}
