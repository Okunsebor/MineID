import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class IssueCertificateDto {
  @IsString()
  @IsNotEmpty()
  batchId: string;

  @IsString()
  @IsNotEmpty()
  destinationCountry: string;

  @IsString()
  @IsNotEmpty()
  buyerName: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
