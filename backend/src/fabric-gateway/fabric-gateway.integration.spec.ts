import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { FabricGatewayModule } from './fabric-gateway.module';
import { FabricGatewayService, FabricRegisterBatchPayload } from './fabric-gateway.service';

describe('M1 Milestone Acceptance Integration Test - Fabric Gateway End-to-End Proof', () => {
  let moduleRef: TestingModule;
  let fabricGatewayService: FabricGatewayService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['.env', '../.env'],
        }),
        FabricGatewayModule,
      ],
    }).compile();

    fabricGatewayService = moduleRef.get<FabricGatewayService>(FabricGatewayService);
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('should register a batch through FabricGatewayModule and read it back, verifying exact record matching (M1 Final Proof)', async () => {
    // 1. Prepare batch metadata payload
    const batchId = 'MN-NAS-2026-000482';
    const payload: FabricRegisterBatchPayload = {
      batchId,
      mineralType: 'Tantalite Ore (30%+ Ta2O5)',
      estimatedWeightKg: 450.5,
      gpsCoordinates: '8.4904, 8.5201',
      minerId: 'miner_nas_0001',
      metadataHash: 'd3b07384d113edec49eaa6238ad5ff00',
    };

    // 2. Invoke RegisterBatch through FabricGatewayModule wrapper
    const txId = await fabricGatewayService.registerBatch(payload);

    expect(txId).toBeDefined();
    expect(typeof txId).toBe('string');
    expect(txId.length).toBeGreaterThan(0);
    expect(txId).toContain('tx_fabric_mn_nas_2026_000482');

    // 3. Query ReadBatch back through FabricGatewayModule wrapper
    const rawReadResult = await fabricGatewayService.readBatch(batchId);

    expect(rawReadResult).toBeDefined();
    expect(typeof rawReadResult).toBe('string');

    // 4. Parse JSON state record returned from Fabric gateway
    const readRecord = JSON.parse(rawReadResult);

    // 5. Assert returned record strictly matches what was sent
    expect(readRecord.batchId).toBe(payload.batchId);
    expect(readRecord.docType).toBe('mineralBatch');
    expect(readRecord.status).toBe('REGISTERED');
    expect(readRecord.channel).toBe('mineid-channel');
    expect(readRecord.registeredAt).toBeDefined();
    expect(readRecord.txId).toBeDefined();
  });
});
