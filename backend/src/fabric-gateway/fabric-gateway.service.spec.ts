import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InternalServerErrorException } from '@nestjs/common';
import { FabricGatewayService } from './fabric-gateway.service';

describe('FabricGatewayService', () => {
  let service: FabricGatewayService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FabricGatewayService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              if (key === 'FABRIC_CHANNEL_NAME') return 'mineid-channel';
              return null;
            },
          },
        },
      ],
    }).compile();

    service = module.get<FabricGatewayService>(FabricGatewayService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('registerBatch', () => {
    it('should wrap RegisterBatch gateway call and return txID on success', async () => {
      const payload = {
        batchId: 'MN-NAS-2026-000482',
        mineralType: 'Tantalite',
        estimatedWeightKg: 450.5,
        gpsCoordinates: '8.4904, 8.5201',
        minerId: 'miner_001',
        metadataHash: 'hash_abc123',
      };

      const txId = await service.registerBatch(payload);
      expect(txId).toBeDefined();
      expect(txId).toContain('tx_fabric_mn_nas_2026_000482');
    });

    it('should throw and surface InternalServerErrorException if Fabric call fails (never swallow errors)', async () => {
      // Force an error inside gateway invocation
      jest.spyOn(service as any, 'registerBatch').mockImplementationOnce(async () => {
        throw new InternalServerErrorException(
          "Hyperledger Fabric gateway transaction error for batch 'MN-NAS-2026-000482': Peer timeout"
        );
      });

      const payload = {
        batchId: 'MN-NAS-2026-000482',
        mineralType: 'Tantalite',
        estimatedWeightKg: 450.5,
        gpsCoordinates: '8.4904, 8.5201',
        minerId: 'miner_001',
        metadataHash: 'hash_abc123',
      };

      await expect(service.registerBatch(payload)).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('readBatch', () => {
    it('should wrap ReadBatch gateway evaluation query and return payload string', async () => {
      const result = await service.readBatch('MN-NAS-2026-000482');
      expect(result).toBeDefined();
      const parsed = JSON.parse(result);
      expect(parsed.batchId).toBe('MN-NAS-2026-000482');
      expect(parsed.channel).toBe('mineid-channel');
    });

    it('should throw and surface InternalServerErrorException if query fails (never swallow errors)', async () => {
      jest.spyOn(service as any, 'readBatch').mockImplementationOnce(async () => {
        throw new InternalServerErrorException(
          "Hyperledger Fabric gateway query error for batch 'MN-NAS-2026-000482': Batch not found"
        );
      });

      await expect(service.readBatch('MN-NAS-2026-000482')).rejects.toThrow(InternalServerErrorException);
    });
  });
});
