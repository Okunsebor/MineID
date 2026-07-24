import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { IdentityService } from './identity.service';
import { IdentityController } from './identity.controller';
import { EncryptionService } from '../common/services/encryption.service';
import { CreateMinerDto } from './dto/create-miner.dto';

describe('IdentityModule Unit & Integration Tests', () => {
  let service: IdentityService;
  let controller: IdentityController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IdentityController],
      providers: [IdentityService, EncryptionService],
    }).compile();

    service = module.get<IdentityService>(IdentityService);
    controller = module.get<IdentityController>(IdentityController);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
    expect(controller).toBeDefined();
  });

  describe('Miner Registration (POST /api/v1/miner-identities)', () => {
    it('should register a new miner identity with encrypted PII and return minerCode', async () => {
      const dto: CreateMinerDto = {
        fullName: 'Musa Ibrahim',
        nationalId: 'NIN-1029384756',
        licenseNumber: 'AML-NAS-2026-88',
        licenseExpiryDate: '2028-12-31',
        phone: '+2348012345678',
        stateCode: 'NAS',
      };

      const result = await controller.register(dto);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.minerCode).toContain('MNR-NAS-');
      expect(result.fullName).toBe('Musa Ibrahim');
      expect(result.nationalId).toBe('NIN-1029384756');
      expect(result.licenseNumber).toBe('AML-NAS-2026-88');
      expect(result.isLicenseValid).toBe(true);
    });

    it('should throw BadRequestException if license number is already registered', async () => {
      const dto: CreateMinerDto = {
        fullName: 'Musa Ibrahim',
        nationalId: 'NIN-1029384756',
        licenseNumber: 'AML-NAS-DUP-01',
        licenseExpiryDate: '2028-12-31',
      };

      await controller.register(dto);
      await expect(controller.register(dto)).rejects.toThrow(BadRequestException);
    });
  });

  describe('Lookup by License Number (GET /api/v1/miner-identities/license/:licenseNumber)', () => {
    it('should find registered miner identity by license number', async () => {
      const dto: CreateMinerDto = {
        fullName: 'Grace Audu',
        nationalId: 'NIN-99887766',
        licenseNumber: 'AML-NAS-LOOKUP-01',
        licenseExpiryDate: '2027-06-30',
        phone: '+2348099887766',
      };

      await controller.register(dto);
      const found = await controller.findByLicenseNumber('AML-NAS-LOOKUP-01');

      expect(found).toBeDefined();
      expect(found.fullName).toBe('Grace Audu');
      expect(found.licenseNumber).toBe('AML-NAS-LOOKUP-01');
      expect(found.isLicenseValid).toBe(true);
    });

    it('should throw NotFoundException if license number is not found', async () => {
      await expect(controller.findByLicenseNumber('NON-EXISTENT-LICENSE')).rejects.toThrow(
        NotFoundException
      );
    });
  });

  describe('Lookup by ID (GET /api/v1/miner-identities/:id)', () => {
    it('should find miner identity by ID', async () => {
      const dto: CreateMinerDto = {
        fullName: 'Danladi Usman',
        nationalId: 'NIN-11223344',
        licenseNumber: 'AML-NAS-ID-01',
        licenseExpiryDate: '2026-12-31',
      };

      const created = await controller.register(dto);
      const found = await controller.findById(created.id);

      expect(found).toBeDefined();
      expect(found.id).toBe(created.id);
      expect(found.fullName).toBe('Danladi Usman');
    });

    it('should throw NotFoundException if ID does not exist', async () => {
      await expect(controller.findById('miner_invalid_id')).rejects.toThrow(NotFoundException);
    });
  });
});
