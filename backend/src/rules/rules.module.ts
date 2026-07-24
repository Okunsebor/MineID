import { Module } from '@nestjs/common';
import { FlagEngineService } from './flag-engine.service';

@Module({
  providers: [FlagEngineService],
  exports: [FlagEngineService],
})
export class RulesModule {}
