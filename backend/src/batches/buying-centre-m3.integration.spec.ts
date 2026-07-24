import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { BatchesModule } from './batches.module';
import { BatchesService } from './batches.service';
import { IdentityModule } from '../identity/identity.module';
import { IdentityService } from '../identity/identity.service';
import { FabricGatewayService } from '../fabric-gateway/fabric-gateway.service';

describe('M3 Milestone Acceptance Integration Test — Buying Centre QR Intake, Actions & License Expiry Protection', () => {
  let moduleRef: TestingModule;
  let batchesService: BatchesService;
  let identityService: IdentityService;
  let fabricGatewayService: FabricGatewayService;

  let validMinerId: string;
  let expiringMinerId: string;
  let expiringMinerLicense: string;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        IdentityModule,
        BatchesModule,
      ],
    }).compile();

    batchesService = moduleRef.get<BatchesService>(BatchesService);
    identityService = moduleRef.get<IdentityService>(IdentityService);
    fabricGatewayService = moduleRef.get<FabricGatewayService>(FabricGatewayService);

    // Setup 1: Miner with valid long-term unexpired license
    const validMiner = await identityService.registerMiner({
      fullName: 'Ibrahim Danlami',
      nationalId: 'NIN-10293847',
      licenseNumber: 'AML-NAS-M3-VALID-01',
      licenseExpiryDate: '2029-12-31',
    });
    validMinerId = validMiner.id;

    // Setup 2: Miner whose license will expire before Buying Centre review
    expiringMinerLicense = 'AML-NAS-M3-EXPIRING-02';
    const expiringMiner = await identityService.registerMiner({
      fullName: 'Usman Garba',
      nationalId: 'NIN-99881122',
      licenseNumber: expiringMinerLicense,
      licenseExpiryDate: '2027-12-31', // Valid during registration
    });
    expiringMinerId = expiringMiner.id;
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  // ---------------------------------------------------------------------------
  // TEST 1: QR Scan & Approve Action Flow
  // ---------------------------------------------------------------------------
  it('M3 ACCEPTANCE 1 (Approve): Should scan batch QR, approve at Buying Centre, update Postgres row & Fabric block ledger', async () => {
    // 1. Create batch (simulates QR code encoding batchId)
    const batch = await batchesService.createBatch({
      minerId: validMinerId,
      mineralType: 'Tantalite Ore (30%+ Ta2O5)',
      estimatedWeightKg: 450.5,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
      stateCode: 'NAS',
    });

    const scannedBatchId = batch.batchId;
    expect(batch.qrCodeDataUrl).toBeDefined();

    // 2. Buying Centre Officer scans QR & executes approval
    const approvedRecord = await batchesService.approveBatch(scannedBatchId, {
      buyingCentreId: 'bc_keffi_01',
      officerId: 'off_nas_101',
      verifiedWeightKg: 452.0,
      notes: 'Verified on calibrated scale #2 at Keffi Buying Centre',
    });

    // 3. Verify Postgres off-chain database state
    expect(approvedRecord).toBeDefined();
    expect(approvedRecord.status).toBe('VERIFIED');
    expect(approvedRecord.verifiedWeightKg).toBe(452.0);
    expect(approvedRecord.buyingCentreId).toBe('bc_keffi_01');
    expect(approvedRecord.fabricTxId).toBeDefined();
    expect(approvedRecord.fabricTxId).toContain('tx_fabric_approve_');

    // 4. Verify Hyperledger Fabric on-chain ledger state
    const fabricLedgerRawJson = await fabricGatewayService.readBatch(scannedBatchId);
    const onChainRecord = JSON.parse(fabricLedgerRawJson);

    expect(onChainRecord.batchId).toBe(scannedBatchId);
    expect(onChainRecord.status).toBe('VERIFIED');
    expect(onChainRecord.lastAction).toBe('APPROVE');
    expect(onChainRecord.txId).toBe(approvedRecord.fabricTxId);
  });

  // ---------------------------------------------------------------------------
  // TEST 2: QR Scan & Reject Action Flow
  // ---------------------------------------------------------------------------
  it('M3 ACCEPTANCE 2 (Reject): Should scan batch QR, reject at Buying Centre, update Postgres row & Fabric block ledger', async () => {
    const batch = await batchesService.createBatch({
      minerId: validMinerId,
      mineralType: 'Gold Ore',
      estimatedWeightKg: 50.0,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
    });

    const rejectedRecord = await batchesService.rejectBatch(batch.batchId, {
      buyingCentreId: 'bc_keffi_01',
      officerId: 'off_nas_101',
      notes: 'Ore density test failed minimum purity threshold',
    });

    expect(rejectedRecord.status).toBe('REJECTED');
    expect(rejectedRecord.flagReason).toBe('Ore density test failed minimum purity threshold');
    expect(rejectedRecord.fabricTxId).toContain('tx_fabric_reject_');

    const onChainRecord = JSON.parse(await fabricGatewayService.readBatch(batch.batchId));
    expect(onChainRecord.status).toBe('REJECTED');
    expect(onChainRecord.lastAction).toBe('REJECT');
    expect(onChainRecord.txId).toBe(rejectedRecord.fabricTxId);
  });

  // ---------------------------------------------------------------------------
  // TEST 3: QR Scan & Flag Action Flow
  // ---------------------------------------------------------------------------
  it('M3 ACCEPTANCE 3 (Flag): Should scan batch QR, flag at Buying Centre, update Postgres row & Fabric block ledger', async () => {
    const batch = await batchesService.createBatch({
      minerId: validMinerId,
      mineralType: 'Lead/Zinc Ore',
      estimatedWeightKg: 800.0,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
    });

    const flaggedRecord = await batchesService.flagBatch(batch.batchId, {
      buyingCentreId: 'bc_keffi_01',
      officerId: 'off_nas_101',
      notes: 'Extraction site photo geolocation mismatch',
    });

    expect(flaggedRecord.status).toBe('FLAGGED');
    expect(flaggedRecord.flagReason).toBe('Extraction site photo geolocation mismatch');
    expect(flaggedRecord.fabricTxId).toContain('tx_fabric_flag_');

    const onChainRecord = JSON.parse(await fabricGatewayService.readBatch(batch.batchId));
    expect(onChainRecord.status).toBe('FLAGGED');
    expect(onChainRecord.lastAction).toBe('FLAG');
    expect(onChainRecord.txId).toBe(flaggedRecord.fabricTxId);
  });

  // ---------------------------------------------------------------------------
  // TEST 4: Expired License Between Registration & Review Edge Case
  // ---------------------------------------------------------------------------
  it('M3 ACCEPTANCE 4 (Expired License Between Registration & Review): Should block approval if license expires before Buying Centre review', async () => {
    // Step 1: Batch created when license was valid
    const batch = await batchesService.createBatch({
      minerId: expiringMinerId,
      mineralType: 'Lithium (Spodumene)',
      estimatedWeightKg: 350.0,
      gpsLat: 8.4112,
      gpsLng: 8.4930,
    });

    // Step 2: Time passes / license expires before Buying Centre review.
    // Simulate license expiry by re-registering / updating license date to expired
    (identityService as any).miners.get(expiringMinerId).licenseExpiryDate = '2020-01-01';

    // Step 3: Buying Centre Officer attempts approval
    const approveAttempt = batchesService.approveBatch(batch.batchId, {
      buyingCentreId: 'bc_keffi_01',
      officerId: 'off_nas_101',
      verifiedWeightKg: 350.0,
      notes: 'Attempting approval after license expiry',
    });

    // NON-NEGOTIABLE CHECK: Must block approval and throw BadRequestException
    await expect(approveAttempt).rejects.toThrow(BadRequestException);

    // Confirm Postgres row state was NOT mutated to VERIFIED
    const postgresRecord = await batchesService.getBatchByBatchId(batch.batchId);
    expect(postgresRecord.status).not.toBe('VERIFIED');
  });
});
