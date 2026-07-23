import { Module } from '@nestjs/common';
import { BatchesController } from './batches.controller';
import { BatchesService } from './batches.service';
import { IdentityModule } from '../identity/identity.module';
import { FabricGatewayModule } from '../fabric-gateway/fabric-gateway.module';

@Module({
  imports: [IdentityModule, FabricGatewayModule],
  controllers: [BatchesController],
  providers: [BatchesService],
  exports: [BatchesService],
})
export class BatchesModule {}
