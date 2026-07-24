import { Module } from '@nestjs/common';
import { BatchesController } from './batches.controller';
import { BatchesService } from './batches.service';
import { IdentityModule } from '../identity/identity.module';
import { FabricGatewayModule } from '../fabric-gateway/fabric-gateway.module';
import { EventsModule } from '../events/events.module';

@Module({
  imports: [IdentityModule, FabricGatewayModule, EventsModule],
  controllers: [BatchesController],
  providers: [BatchesService],
  exports: [BatchesService],
})
export class BatchesModule {}
