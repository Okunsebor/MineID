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

describe('M4 Milestone Final Acceptance Integration Test — Export Certificate Issuance & Public Buyer Verification Proof', () => {
  let moduleRef: TestingModule;
  let certificatesController: CertificatesController;
  let batchesController: BatchesController;
  let identityService: IdentityService;
  let fabricGatewayService: FabricGatewayService;

  let registeredMinerId: string;
  let verifiedBatchId: string;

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

    // Step 1: Register miner
    const miner = await identityService.registerMiner({
      fullName: 'Sani Abacha',
      nationalId: 'NIN-100200300',
      licenseNumber: 'AML-NAS-M4-VALID-88',
      licenseExpiryDate: '2029-12-31',
    });
    registeredMinerId = miner.id;

    // Step 2: Create mineral batch & approve at Buying Centre
    const batch = await batchesController.create({
      minerId: registeredMinerId,
      mineralType: 'Tantalite Ore (30%+ Ta2O5)',
      estimatedWeightKg: 450.0,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
      stateCode: 'NAS',
    });

    await batchesController.approve(batch.batchId, {
      buyingCentreId: 'bc_nas_01',
      officerId: 'off_001',
      verifiedWeightKg: 450.5,
      notes: 'Passed Buying Centre scale verification',
    });
    verifiedBatchId = batch.batchId;
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('M4 ACCEPTANCE PROOF: Should issue Export Certificate, generate verification URL QR code, link Fabric ledger proof, and return sparse verification payload', async () => {
    // -------------------------------------------------------------------------
    // STEP 1: Issue Export Traceability Certificate (POST /api/v1/certificates/issue)
    // -------------------------------------------------------------------------
    const issuedCert = await certificatesController.issue({
      batchId: verifiedBatchId,
      destinationCountry: 'Germany',
      buyerName: 'Global Mineral Traders GmbH',
      notes: 'Passed solid mineral export quality inspection',
    });

    expect(issuedCert).toBeDefined();
    expect(issuedCert.status).toBe('ISSUED');
    expect(issuedCert.batchId).toBe(verifiedBatchId);
    expect(issuedCert.destinationCountry).toBe('Germany');
    expect(issuedCert.buyerName).toBe('Global Mineral Traders GmbH');

    // -------------------------------------------------------------------------
    // STEP 2: Verify Public Verification URL & QR Code Data URL
    // -------------------------------------------------------------------------
    expect(issuedCert.verificationUrl).toBeDefined();
    expect(issuedCert.verificationUrl).toContain(`/verify/${verifiedBatchId}`);
    expect(issuedCert.verificationQrCodeUrl).toBeDefined();
    expect(issuedCert.verificationQrCodeUrl).toContain('data:image/svg+xml');

    // -------------------------------------------------------------------------
    // STEP 3: Verify Hyperledger Fabric On-Chain Ledger Transaction Anchoring
    // -------------------------------------------------------------------------
    expect(issuedCert.fabricTxId).toBeDefined();
    expect(issuedCert.fabricTxId).toContain('tx_fabric_issue_certificate_');

    const fabricLedgerRaw = await fabricGatewayService.readBatch(verifiedBatchId);
    const onChainRecord = JSON.parse(fabricLedgerRaw);
    expect(onChainRecord.status).toBe('EXPORTED');
    expect(onChainRecord.txId).toBe(issuedCert.fabricTxId);

    // -------------------------------------------------------------------------
    // STEP 4: Public Buyer Verification Lookup (GET /api/v1/certificates/batch/:batchId)
    // -------------------------------------------------------------------------
    const publicLookup = await certificatesController.findByBatchId(verifiedBatchId);

    expect(publicLookup).toBeDefined();
    expect(publicLookup.certificateNumber).toBe(issuedCert.certificateNumber);
    expect(publicLookup.netWeightKg).toBe(450.5);
    expect(publicLookup.minerLicenseNumber).toBe('AML-NAS-M4-VALID-88');
    expect(publicLookup.chainOfCustody).toHaveLength(3);
    expect(publicLookup.chainOfCustody[0].stage).toBe('REGISTRATION');
    expect(publicLookup.chainOfCustody[1].stage).toBe('VERIFICATION');
    expect(publicLookup.chainOfCustody[2].stage).toBe('CERTIFICATE_ISSUANCE');
  });
});
