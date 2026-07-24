import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { EncryptionService } from '../common/services/encryption.service';
import { CreateMinerDto } from './dto/create-miner.dto';

export interface MinerIdentityRecord {
  id: string;
  minerCode: string;
  fullNameEncrypted: string;
  nationalIdEncrypted: string;
  licenseNumberEncrypted: string;
  phoneEncrypted?: string;
  licenseExpiryDate: string;
  stateCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedMinerResponse {
  id: string;
  minerCode: string;
  fullName: string;
  nationalId: string;
  licenseNumber: string;
  phone?: string;
  licenseExpiryDate: string;
  stateCode: string;
  isLicenseValid: boolean;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class IdentityService {
  private readonly logger = new Logger(IdentityService.name);
  private readonly miners = new Map<string, MinerIdentityRecord>();
  private readonly licenseIndex = new Map<string, string>(); // Plaintext licenseNumber -> id

  constructor(private readonly encryptionService: EncryptionService) {}

  /**
   * Helper checking if license expiry date is unexpired.
   */
  private checkLicenseValid(licenseExpiryDate: string): boolean {
    const expiry = new Date(licenseExpiryDate);
    return expiry >= new Date();
  }

  /**
   * Formats a stored encrypted record into a decrypted response object.
   */
  private formatDecryptedResponse(record: MinerIdentityRecord): DecryptedMinerResponse {
    return {
      id: record.id,
      minerCode: record.minerCode,
      fullName: this.encryptionService.decrypt(record.fullNameEncrypted),
      nationalId: this.encryptionService.decrypt(record.nationalIdEncrypted),
      licenseNumber: this.encryptionService.decrypt(record.licenseNumberEncrypted),
      phone: record.phoneEncrypted ? this.encryptionService.decrypt(record.phoneEncrypted) : undefined,
      licenseExpiryDate: record.licenseExpiryDate,
      stateCode: record.stateCode,
      isLicenseValid: this.checkLicenseValid(record.licenseExpiryDate),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  /**
   * Registers a new miner identity. Encrypts all PII (name, license number, national ID, phone)
   * at rest via AES-256-GCM for NDPR compliance.
   */
  async registerMiner(dto: CreateMinerDto): Promise<DecryptedMinerResponse> {
    const trimmedLicense = dto.licenseNumber.trim();
    
    // Check if license is already registered
    if (this.licenseIndex.has(trimmedLicense)) {
      throw new BadRequestException(`License number '${trimmedLicense}' is already registered.`);
    }

    const id = `miner_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const seq = String(this.miners.size + 1).padStart(5, '0');
    const stateCode = (dto.stateCode || 'NAS').toUpperCase();
    const minerCode = `MNR-${stateCode}-${seq}`;

    // NDPR Compliance: Encrypt all PII fields at rest
    const fullNameEncrypted = this.encryptionService.encrypt(dto.fullName);
    const nationalIdEncrypted = this.encryptionService.encrypt(dto.nationalId);
    const licenseNumberEncrypted = this.encryptionService.encrypt(trimmedLicense);
    const phoneEncrypted = dto.phone ? this.encryptionService.encrypt(dto.phone) : undefined;

    const now = new Date().toISOString();
    const record: MinerIdentityRecord = {
      id,
      minerCode,
      fullNameEncrypted,
      nationalIdEncrypted,
      licenseNumberEncrypted,
      phoneEncrypted,
      licenseExpiryDate: dto.licenseExpiryDate,
      stateCode,
      createdAt: now,
      updatedAt: now,
    };

    this.miners.set(id, record);
    this.licenseIndex.set(trimmedLicense, id);

    this.logger.log(`[IdentityService] Registered miner identity '${minerCode}' with encrypted PII [NDPR Enforced]`);
    return this.formatDecryptedResponse(record);
  }

  /**
   * Lookup miner identity by License ID (License Number).
   */
  async getMinerByLicenseNumber(licenseNumber: string): Promise<DecryptedMinerResponse> {
    const trimmed = licenseNumber.trim();
    const minerId = this.licenseIndex.get(trimmed);

    if (!minerId) {
      // Fallback linear scan in case index miss
      for (const record of this.miners.values()) {
        const decryptedLicense = this.encryptionService.decrypt(record.licenseNumberEncrypted);
        if (decryptedLicense === trimmed) {
          return this.formatDecryptedResponse(record);
        }
      }
      throw new NotFoundException(`Miner identity with license number '${trimmed}' not found.`);
    }

    const record = this.miners.get(minerId);
    if (!record) {
      throw new NotFoundException(`Miner identity with license number '${trimmed}' not found.`);
    }

    return this.formatDecryptedResponse(record);
  }

  /**
   * Lookup miner identity by internal ID / UUID.
   */
  async getMinerById(id: string): Promise<DecryptedMinerResponse> {
    const record = this.miners.get(id);
    if (!record) {
      throw new NotFoundException(`Miner identity with ID '${id}' not found.`);
    }
    return this.formatDecryptedResponse(record);
  }

  /**
   * List all registered miner identities.
   */
  async getAllMiners(): Promise<DecryptedMinerResponse[]> {
    return Array.from(this.miners.values()).map((rec) => this.formatDecryptedResponse(rec));
  }

  /**
   * Validates miner license status. Unexpired check is non-negotiable for buying centre approval.
   */
  async validateLicense(minerId: string): Promise<{ valid: boolean; reason?: string }> {
    const record = this.miners.get(minerId);
    if (!record) {
      return { valid: false, reason: 'Miner identity record not found' };
    }

    const valid = this.checkLicenseValid(record.licenseExpiryDate);
    if (!valid) {
      return { valid: false, reason: `License expired on ${record.licenseExpiryDate}` };
    }

    return { valid: true };
  }
}
