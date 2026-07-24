import { Module } from '@nestjs/common';
import { CertificatesController } from './certificates.controller';
import { CertificatesService } from './certificates.service';
import { BatchesModule } from '../batches/batches.module';
import { IdentityModule } from '../identity/identity.module';
import { FabricGatewayModule } from '../fabric-gateway/fabric-gateway.module';

@Module({
  imports: [BatchesModule, IdentityModule, FabricGatewayModule],
  controllers: [CertificatesController],
  providers: [CertificatesService],
  exports: [CertificatesService],
})
export class CertificatesModule {}
