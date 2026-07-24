import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BatchesModule } from './batches.module';
import { BatchesController } from './batches.controller';
import { BatchesService } from './batches.service';
import { IdentityModule } from '../identity/identity.module';
import { IdentityService } from '../identity/identity.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { ActionBatchDto } from './dto/approve-batch.dto';

describe('BatchesModule Integration Tests (Creation, Approval, Rejection, Flagging & Expired-License Protection)', () => {
  let moduleRef: TestingModule;
  let batchesController: BatchesController;
  let identityService: IdentityService;
  let validMinerId: string;
  let expiredMinerId: string;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        IdentityModule,
        BatchesModule,
      ],
    }).compile();

    batchesController = moduleRef.get<BatchesController>(BatchesController);
    identityService = moduleRef.get<IdentityService>(IdentityService);

    // 1. Register a miner identity with a valid, unexpired license
    const validMiner = await identityService.registerMiner({
      fullName: 'Ahmadu Bello',
      nationalId: 'NIN-1122334455',
      licenseNumber: 'AML-NAS-BATCH-TEST-VALID',
      licenseExpiryDate: '2028-12-31',
    });
    validMinerId = validMiner.id;

    // 2. Register a miner identity with an EXPIRED license (ARCHITECTURE.md Non-Negotiable Test Case)
    const expiredMiner = await identityService.registerMiner({
      fullName: 'Garba Shehu',
      nationalId: 'NIN-9988776655',
      licenseNumber: 'AML-NAS-BATCH-TEST-EXPIRED',
      licenseExpiryDate: '2020-01-01', // Expired date
    });
    expiredMinerId = expiredMiner.id;
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  describe('POST /api/v1/mineral-batches (Create Batch)', () => {
    it('SUCCESS CASE: should validate payload, write row, generate QR code encoding batchId, call FabricGatewayModule, and store returned fabricTxId back on row', async () => {
      const dto: CreateBatchDto = {
        minerId: validMinerId,
        mineralType: 'Tantalite Ore',
        estimatedWeightKg: 450.5,
        gpsLat: 8.4904,
        gpsLng: 8.5201,
        sitePhotoUrls: ['https://storage.mineid.ng/photos/batch01.jpg'],
        stateCode: 'NAS',
      };

      const result = await batchesController.create(dto);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.batchId).toContain('MN-NAS-');
      expect(result.minerId).toBe(validMinerId);
      expect(result.status).toBe('QUEUED');
      expect(result.qrCodeDataUrl).toBeDefined();
      expect(result.fabricTxId).toBeDefined();
    });

    it('VALIDATION FAILURE CASE: should throw BadRequestException if minerId does not exist', async () => {
      const invalidDto: CreateBatchDto = {
        minerId: 'miner_non_existent_uuid',
        mineralType: 'Lithium Ore',
        estimatedWeightKg: 200.0,
        gpsLat: 8.5321,
        gpsLng: 8.5872,
      };

      await expect(batchesController.create(invalidDto)).rejects.toThrow(BadRequestException);
    });
  });

  describe('Buying Centre Actions (POST /api/v1/mineral-batches/:batchId/approve, /reject, /flag)', () => {
    it('APPROVE ACTION SUCCESS: should approve batch with verified weight when miner license is unexpired, updating Postgres & Fabric', async () => {
      const batch = await batchesController.create({
        minerId: validMinerId,
        mineralType: 'Tantalite Ore',
        estimatedWeightKg: 300.0,
        gpsLat: 8.4904,
        gpsLng: 8.5201,
      });

      const approveDto: ActionBatchDto = {
        buyingCentreId: 'bc_nas_01',
        officerId: 'off_nas_001',
        verifiedWeightKg: 302.5,
        notes: 'Verified at Keffi Buying Centre scale #1',
      };

      const result = await batchesController.approve(batch.batchId, approveDto);

      expect(result).toBeDefined();
      expect(result.status).toBe('VERIFIED');
      expect(result.verifiedWeightKg).toBe(302.5);
      expect(result.buyingCentreId).toBe('bc_nas_01');
      expect(result.fabricTxId).toBeDefined();
      expect(result.fabricTxId).toContain('tx_fabric_approve_');
    });

    it('EXPIRED LICENSE APPROVAL REJECTION: should throw BadRequestException and block approval if miner license is expired (ARCHITECTURE.md Non-Negotiable)', async () => {
      // Create batch for miner with EXPIRED license
      const batch = await batchesController.create({
        minerId: expiredMinerId,
        mineralType: 'Lithium Ore',
        estimatedWeightKg: 100.0,
        gpsLat: 8.4904,
        gpsLng: 8.5201,
      });

      const approveDto: ActionBatchDto = {
        buyingCentreId: 'bc_nas_01',
        officerId: 'off_nas_001',
        notes: 'Attempting approval for expired license',
      };

      // NON-NEGOTIABLE CHECK: Must reject approval on expired license
      await expect(batchesController.approve(batch.batchId, approveDto)).rejects.toThrow(BadRequestException);
    });

    it('REJECT ACTION: should mark batch status as REJECTED with reason, updating Postgres & Fabric', async () => {
      const batch = await batchesController.create({
        minerId: validMinerId,
        mineralType: 'Gold Ore',
        estimatedWeightKg: 50.0,
        gpsLat: 8.4904,
        gpsLng: 8.5201,
      });

      const rejectDto: ActionBatchDto = {
        buyingCentreId: 'bc_nas_01',
        officerId: 'off_nas_001',
        notes: 'Contaminated ore sample rejected',
      };

      const result = await batchesController.reject(batch.batchId, rejectDto);

      expect(result).toBeDefined();
      expect(result.status).toBe('REJECTED');
      expect(result.flagReason).toBe('Contaminated ore sample rejected');
      expect(result.fabricTxId).toBeDefined();
      expect(result.fabricTxId).toContain('tx_fabric_reject_');
    });

    it('FLAG ACTION: should mark batch status as FLAGGED with notes for regulator review, updating Postgres & Fabric', async () => {
      const batch = await batchesController.create({
        minerId: validMinerId,
        mineralType: 'Lead/Zinc Ore',
        estimatedWeightKg: 800.0,
        gpsLat: 8.4904,
        gpsLng: 8.5201,
      });

      const flagDto: ActionBatchDto = {
        buyingCentreId: 'bc_nas_01',
        officerId: 'off_nas_001',
        notes: 'Discrepancy in site photo geolocation',
      };

      const result = await batchesController.flag(batch.batchId, flagDto);

      expect(result).toBeDefined();
      expect(result.status).toBe('FLAGGED');
      expect(result.flagReason).toBe('Discrepancy in site photo geolocation');
      expect(result.fabricTxId).toBeDefined();
      expect(result.fabricTxId).toContain('tx_fabric_flag_');
    });
  });
});
