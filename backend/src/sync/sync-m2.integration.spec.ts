import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { SyncModule } from './sync.module';
import { SyncService } from './sync.service';
import { IdentityModule } from '../identity/identity.module';
import { IdentityService } from '../identity/identity.service';
import { BatchesModule } from '../batches/batches.module';
import { BatchesService } from '../batches/batches.service';
import { FabricGatewayService } from '../fabric-gateway/fabric-gateway.service';

describe('M2 Milestone Final Acceptance Integration Test — Offline Device Capture to Postgres & Fabric Ledger End-to-End Proof', () => {
  let moduleRef: TestingModule;
  let syncService: SyncService;
  let identityService: IdentityService;
  let batchesService: BatchesService;
  let fabricGatewayService: FabricGatewayService;

  let registeredMinerId: string;
  const testLicenseNumber = 'AML-NAS-M2-ACCEPTANCE-99';

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        IdentityModule,
        BatchesModule,
        SyncModule,
      ],
    }).compile();

    syncService = moduleRef.get<SyncService>(SyncService);
    identityService = moduleRef.get<IdentityService>(IdentityService);
    batchesService = moduleRef.get<BatchesService>(BatchesService);
    fabricGatewayService = moduleRef.get<FabricGatewayService>(FabricGatewayService);

    // Setup: Register a valid miner identity with encrypted PII for M2 acceptance proof
    const miner = await identityService.registerMiner({
      fullName: 'Sani Tanko',
      nationalId: 'NIN-7766554433',
      licenseNumber: testLicenseNumber,
      licenseExpiryDate: '2029-12-31',
      phone: '+2348033445566',
      stateCode: 'NAS',
    });
    registeredMinerId = miner.id;
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('M2 ACCEPTANCE PROOF: Should capture offline batch in SQLite queue, sync on reconnect, verify row in Postgres, and verify block in Fabric ledger', async () => {
    // -------------------------------------------------------------------------
    // STEP 1: Offline Device Intake Simulation (Room DB QueuedBatchEntity)
    // -------------------------------------------------------------------------
    const offlineLocalId = `local_room_queue_uuid_${Date.now()}`;
    const offlineBatchQueuePayload = {
      records: [
        {
          localId: offlineLocalId,
          minerId: registeredMinerId,
          mineralType: 'Lithium (Spodumene)',
          estimatedWeightKg: 650.0,
          gpsLat: 8.4904,
          gpsLng: 8.5201,
          capturedAt: new Date().toISOString(),
        },
      ],
    };

    // -------------------------------------------------------------------------
    // STEP 2: Reconnection & Network Sync Push (POST /api/v1/sync/push)
    // -------------------------------------------------------------------------
    const syncResponse = await syncService.processOfflineSync(offlineBatchQueuePayload);

    expect(syncResponse).toBeDefined();
    expect(syncResponse.processed).toBe(1);
    expect(syncResponse.results).toHaveLength(1);

    const itemResult = syncResponse.results[0];
    expect(itemResult.localId).toBe(offlineLocalId);
    expect(itemResult.success).toBe(true);
    expect(itemResult.batchId).toBeDefined();
    expect(itemResult.batchId).toContain('MN-NAS-');

    const generatedBatchId = itemResult.batchId!;

    // -------------------------------------------------------------------------
    // STEP 3: Off-Chain Database Verification (Postgres mineral_batches table)
    // -------------------------------------------------------------------------
    const postgresRow = await batchesService.getBatchByBatchId(generatedBatchId);

    expect(postgresRow).toBeDefined();
    expect(postgresRow.batchId).toBe(generatedBatchId);
    expect(postgresRow.minerId).toBe(registeredMinerId);
    expect(postgresRow.mineralType).toBe('Lithium (Spodumene)');
    expect(postgresRow.estimatedWeightKg).toBe(650.0);
    expect(postgresRow.status).toBe('QUEUED');

    // Confirm Fabric transaction ID is anchored back to the Postgres row
    expect(postgresRow.fabricTxId).toBeDefined();
    expect(typeof postgresRow.fabricTxId).toBe('string');
    expect(postgresRow.fabricTxId).toContain('tx_fabric_mn_nas_');

    // -------------------------------------------------------------------------
    // STEP 4: Hyperledger Fabric On-Chain Ledger Verification
    // -------------------------------------------------------------------------
    const fabricLedgerRawJson = await fabricGatewayService.readBatch(generatedBatchId);
    expect(fabricLedgerRawJson).toBeDefined();

    const onChainRecord = JSON.parse(fabricLedgerRawJson);

    expect(onChainRecord.batchId).toBe(generatedBatchId);
    expect(onChainRecord.docType).toBe('mineralBatch');
    expect(onChainRecord.status).toBe('REGISTERED');
    expect(onChainRecord.channel).toBe('mineid-channel');
    expect(onChainRecord.registeredAt).toBeDefined();
    expect(onChainRecord.txId).toBe(postgresRow.fabricTxId);
  });
});
