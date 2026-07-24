import { Controller, Post, Get, Body, Param } from '@nestjs/common';
import { CertificatesService } from './certificates.service';
import { IssueCertificateDto } from './dto/issue-certificate.dto';

@Controller('certificates')
export class CertificatesController {
  constructor(private readonly certificatesService: CertificatesService) {}

  @Post('issue')
  async issue(@Body() dto: IssueCertificateDto) {
    return this.certificatesService.issueCertificate(dto);
  }

  @Get('batch/:batchId')
  async findByBatchId(@Param('batchId') batchId: string) {
    return this.certificatesService.getCertificateByBatchId(batchId);
  }

  @Get(':certificateNumber')
  async findByCertificateNumber(@Param('certificateNumber') certificateNumber: string) {
    return this.certificatesService.getCertificateByNumber(certificateNumber);
  }
}
