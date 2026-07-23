import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { EncryptionService } from '../common/services/encryption.service';
import { CreateMinerDto } from './dto/create-miner.dto';

export interface MinerIdentityRecord {
  id: string;
  minerCode: string;
  fullNameEncrypted: string;
  nationalIdEncrypted: string;
  licenseNumberEncrypted: string;
  licenseExpiryDate: string;
  stateCode: string;
  createdAt: string;
}

@Injectable()
export class IdentityService {
  private readonly logger = new Logger(IdentityService.name);
  // In-memory store fallback for initial boot; SQL pool attached in DB service
  private readonly miners = new Map<string, MinerIdentityRecord>();

  constructor(private readonly encryptionService: EncryptionService) {}

  /**
   * Registers a new miner. Encrypts all personal identifying information (PII)
   * before storing to guarantee NDPR compliance.
   */
  async registerMiner(dto: CreateMinerDto): Promise<{ minerCode: string; id: string }> {
    const id = `miner_${Date.now()}`;
    const seq = String(this.miners.size + 1).padStart(5, '0');
    const stateCode = dto.stateCode || 'NAS';
    const minerCode = `MNR-${stateCode}-${seq}`;

    // NDPR Compliance: Encrypt PII
    const fullNameEncrypted = this.encryptionService.encrypt(dto.fullName);
    const nationalIdEncrypted = this.encryptionService.encrypt(dto.nationalId);
    const licenseNumberEncrypted = this.encryptionService.encrypt(dto.licenseNumber);

    const record: MinerIdentityRecord = {
      id,
      minerCode,
      fullNameEncrypted,
      nationalIdEncrypted,
      licenseNumberEncrypted,
      licenseExpiryDate: dto.licenseExpiryDate,
      stateCode,
      createdAt: new Date().toISOString(),
    };

    this.miners.set(id, record);
    this.logger.log(`[IdentityService] Registered miner ${minerCode} with encrypted PII`);

    return { minerCode, id };
  }

  /**
   * Validates miner license status. Unexpired check is non-negotiable for buying centre approval.
   */
  async validateLicense(minerId: string): Promise<{ valid: boolean; reason?: string }> {
    const miner = this.miners.get(minerId);
    if (!miner) {
      return { valid: false, reason: 'Miner identity record not found' };
    }

    const expiry = new Date(miner.licenseExpiryDate);
    const now = new Date();

    if (expiry < now) {
      return { valid: false, reason: `License expired on ${miner.licenseExpiryDate}` };
    }

    return { valid: true };
  }

  async getMinerById(id: string): Promise<MinerIdentityRecord | undefined> {
    return this.miners.get(id);
  }
}
