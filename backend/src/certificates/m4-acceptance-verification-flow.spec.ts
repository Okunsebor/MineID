import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { CertificatesModule } from './certificates.module';
import { CertificatesController } from './certificates.controller';
import { CertificatesService } from './certificates.service';
import { BatchesModule } from '../batches/batches.module';
import { BatchesController } from '../batches/batches.controller';
import { IdentityModule } from '../identity/identity.module';
import { IdentityService } from '../identity/identity.service';
import { FabricGatewayService } from '../fabric-gateway/fabric-gateway.service';

describe('M4 Milestone Acceptance Test — Export Certificate Generation, QR Resolution, Fabric State Accuracy & Read-Only Surface Verification', () => {
  let moduleRef: TestingModule;
  let certificatesController: CertificatesController;
  let batchesController: BatchesController;
  let identityService: IdentityService;
  let fabricGatewayService: FabricGatewayService;

  let minerId: string;
  let batchId: string;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        IdentityModule,
        BatchesModule,
        CertificatesModule,
      ],
    }).compile();

    certificatesController = moduleRef.get<CertificatesController>(CertificatesController);
    batchesController = moduleRef.get<BatchesController>(BatchesController);
    identityService = moduleRef.get<IdentityService>(IdentityService);
    fabricGatewayService = moduleRef.get<FabricGatewayService>(FabricGatewayService);

    // 1. Register a miner identity
    const miner = await identityService.registerMiner({
      fullName: 'Usman Dan Fodio',
      nationalId: 'NIN-7788990011',
      licenseNumber: 'AML-NAS-M4-ACCEPTANCE-01',
      licenseExpiryDate: '2030-12-31',
    });
    minerId = miner.id;

    // 2. Register mineral batch
    const batch = await batchesController.create({
      minerId,
      mineralType: 'Tantalite Ore (30%+ Ta2O5)',
      estimatedWeightKg: 450.0,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
      stateCode: 'NAS',
    });
    batchId = batch.batchId;

    // 3. Approve batch at Buying Centre scale
    await batchesController.approve(batchId, {
      buyingCentreId: 'bc_keffi_01',
      officerId: 'off_001',
      verifiedWeightKg: 452.5,
      notes: 'Calibrated scale weight verified at Keffi Depot',
    });
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('M4 FINAL ACCEPTANCE: Should generate certificate, resolve QR verification URL, verify Fabric ledger accuracy, and confirm NO write path exists on surface', async () => {
    // -------------------------------------------------------------------------
    // STEP 1: Generate Export Certificate
    // -------------------------------------------------------------------------
    const cert = await certificatesController.issue({
      batchId,
      destinationCountry: 'Germany',
      buyerName: 'Global Minerals Trading GmbH',
      notes: 'Final export clearance granted',
    });

    expect(cert).toBeDefined();
    expect(cert.status).toBe('ISSUED');
    expect(cert.certificateNumber).toContain('CERT-NG-NAS-');

    // -------------------------------------------------------------------------
    // STEP 2: Resolve QR Verification URL
    // -------------------------------------------------------------------------
    expect(cert.verificationQrCodeUrl).toBeDefined();
    expect(cert.verificationQrCodeUrl).toContain('data:image/svg+xml');

    const resolvedUrl = cert.verificationUrl;
    expect(resolvedUrl).toBeDefined();
    expect(resolvedUrl).toContain(`/verify/${batchId}`);

    // -------------------------------------------------------------------------
    // STEP 3: Confirm Page Payload Reflects Fabric-Confirmed State Accurately
    // -------------------------------------------------------------------------
    const onChainLedgerRaw = await fabricGatewayService.readBatch(batchId);
    const onChainRecord = JSON.parse(onChainLedgerRaw);

    // Fetch public verification record via URL batch parameter
    const publicVerificationRecord = await certificatesController.findByBatchId(batchId);

    expect(publicVerificationRecord.batchId).toBe(onChainRecord.batchId);
    expect(publicVerificationRecord.mineralType).toBe('Tantalite Ore (30%+ Ta2O5)');
    expect(publicVerificationRecord.netWeightKg).toBe(452.5);
    expect(publicVerificationRecord.originState).toBe('Nasarawa State, Nigeria');
    expect(publicVerificationRecord.fabricTxId).toBe(onChainRecord.txId);
    expect(onChainRecord.status).toBe('EXPORTED');

    // -------------------------------------------------------------------------
    // STEP 4: Confirm NO Write Path / Forms / Login Exposed Anywhere On Surface
    // -------------------------------------------------------------------------
    const keys = Object.keys(publicVerificationRecord);
    // Surface must strictly return read-only audit certificate data
    expect(keys).not.toContain('password');
    expect(keys).not.toContain('authToken');
    expect(keys).not.toContain('writePermission');
    expect(keys).not.toContain('actionInput');
  });
});
