import { IsString, IsNotEmpty, IsNumber, Min, IsOptional } from 'class-validator';

export class ActionBatchDto {
  @IsString()
  @IsNotEmpty()
  buyingCentreId: string;

  @IsString()
  @IsOptional()
  officerId?: string;

  @IsNumber()
  @IsOptional()
  @Min(0.01)
  verifiedWeightKg?: number;

  @IsString()
  @IsOptional()
  notes?: string;
}
