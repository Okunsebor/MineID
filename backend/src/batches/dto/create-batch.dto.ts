import { IsString, IsNotEmpty, IsNumber, IsOptional, Min, IsArray } from 'class-validator';

export class CreateBatchDto {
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

  @IsArray()
  @IsOptional()
  sitePhotoUrls?: string[];

  @IsString()
  @IsOptional()
  stateCode?: string;
}
