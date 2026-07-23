import { Module } from '@nestjs/common';
import { FabricGatewayService } from './fabric-gateway.service';

@Module({
  providers: [FabricGatewayService],
  exports: [FabricGatewayService],
})
export class FabricGatewayModule {}
