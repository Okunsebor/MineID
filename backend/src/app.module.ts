import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { IdentityModule } from './identity/identity.module';
import { BatchesModule } from './batches/batches.module';
import { SyncModule } from './sync/sync.module';
import { FabricGatewayModule } from './fabric-gateway/fabric-gateway.module';
import { AuthModule } from './auth/auth.module';
import { CertificatesModule } from './certificates/certificates.module';
import { RulesModule } from './rules/rules.module';
import { EventsModule } from './events/events.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
    }),
    IdentityModule,
    BatchesModule,
    SyncModule,
    FabricGatewayModule,
    AuthModule,
    CertificatesModule,
    RulesModule,
    EventsModule,
    HealthModule,
  ],
})
export class AppModule {}
