import { Module } from '@nestjs/common';
import { IdentityService } from './identity.service';
import { IdentityController } from './identity.controller';
import { EncryptionService } from '../common/services/encryption.service';

@Module({
  controllers: [IdentityController],
  providers: [IdentityService, EncryptionService],
  exports: [IdentityService],
})
export class IdentityModule {}
