import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CertificatesModule } from './certificates.module';
import { CertificatesController } from './certificates.controller';
import { CertificatesService } from './certificates.service';
import { BatchesModule } from '../batches/batches.module';
import { BatchesController } from '../batches/batches.controller';
import { IdentityModule } from '../identity/identity.module';
import { IdentityService } from '../identity/identity.service';
import { IssueCertificateDto } from './dto/issue-certificate.dto';

describe('CertificatesModule Unit & Integration Tests', () => {
  let moduleRef: TestingModule;
  let certificatesController: CertificatesController;
  let batchesController: BatchesController;
  let identityService: IdentityService;
  let minerId: string;
  let verifiedBatchId: string;
  let queuedBatchId: string;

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

    // 1. Setup valid miner
    const miner = await identityService.registerMiner({
      fullName: 'Bello Masari',
      nationalId: 'NIN-99001122',
      licenseNumber: 'AML-NAS-CERT-TEST-01',
      licenseExpiryDate: '2029-12-31',
    });
    minerId = miner.id;

    // 2. Setup a VERIFIED batch
    const b1 = await batchesController.create({
      minerId,
      mineralType: 'Tantalite Ore',
      estimatedWeightKg: 500.0,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
    });
    await batchesController.approve(b1.batchId, {
      buyingCentreId: 'bc_nas_01',
      verifiedWeightKg: 502.0,
      notes: 'Approved at Buying Centre',
    });
    verifiedBatchId = b1.batchId;

    // 3. Setup a QUEUED batch (not yet verified)
    const b2 = await batchesController.create({
      minerId,
      mineralType: 'Lithium Ore',
      estimatedWeightKg: 200.0,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
    });
    queuedBatchId = b2.batchId;
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  describe('POST /api/v1/certificates/issue (Export Certificate Issuance)', () => {
    it('SUCCESS CASE: should compile full chain-of-custody, generate verification URL QR code, link Fabric tx history, and issue certificate', async () => {
      const dto: IssueCertificateDto = {
        batchId: verifiedBatchId,
        destinationCountry: 'Germany',
        buyerName: 'Global Minerals Trading GmbH',
        notes: 'Compliance verified for export dispatch',
      };

      const cert = await certificatesController.issue(dto);

      expect(cert).toBeDefined();
      expect(cert.certificateNumber).toContain('CERT-NG-NAS-');
      expect(cert.batchId).toBe(verifiedBatchId);
      expect(cert.status).toBe('ISSUED');
      expect(cert.destinationCountry).toBe('Germany');
      expect(cert.buyerName).toBe('Global Minerals Trading GmbH');

      // Verify QR Code encodes the full Public Verification URL (NOT just batch ID)
      expect(cert.verificationUrl).toBeDefined();
      expect(cert.verificationUrl).toContain(`/verify/${verifiedBatchId}`);
      expect(cert.verificationQrCodeUrl).toBeDefined();
      expect(cert.verificationQrCodeUrl).toContain('data:image/svg+xml');

      // Verify Fabric Transaction ID anchor
      expect(cert.fabricTxId).toBeDefined();
      expect(cert.fabricTxId).toContain('tx_fabric_issue_certificate_');

      // Verify Full Chain-of-Custody History compiled
      expect(cert.chainOfCustody).toBeDefined();
      expect(cert.chainOfCustody.length).toBe(3);
      expect(cert.chainOfCustody[0].stage).toBe('REGISTRATION');
      expect(cert.chainOfCustody[1].stage).toBe('VERIFICATION');
      expect(cert.chainOfCustody[2].stage).toBe('CERTIFICATE_ISSUANCE');
    });

    it('UNVERIFIED BATCH REJECTION: should throw BadRequestException if batch is not VERIFIED', async () => {
      const dto: IssueCertificateDto = {
        batchId: queuedBatchId,
        destinationCountry: 'China',
        buyerName: 'Asia Metal Corp',
      };

      await expect(certificatesController.issue(dto)).rejects.toThrow(BadRequestException);
    });

    it('LOOKUP BY NUMBER: should find issued certificate by certificate number', async () => {
      const certByBatch = await certificatesController.findByBatchId(verifiedBatchId);
      expect(certByBatch).toBeDefined();

      const certByNumber = await certificatesController.findByCertificateNumber(certByBatch.certificateNumber);
      expect(certByNumber).toBeDefined();
      expect(certByNumber.certificateNumber).toBe(certByBatch.certificateNumber);
    });
  });
});
