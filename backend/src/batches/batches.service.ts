import { Injectable, Logger, BadRequestException, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { CreateBatchDto } from './dto/create-batch.dto';
import { ActionBatchDto } from './dto/approve-batch.dto';
import { IdentityService } from '../identity/identity.service';
import { FabricGatewayService } from '../fabric-gateway/fabric-gateway.service';

export interface MineralBatchRecord {
  id: string;
  batchId: string;
  minerId: string;
  mineralType: string;
  estimatedWeightKg: number;
  verifiedWeightKg?: number;
  gpsLat: number;
  gpsLng: number;
  sitePhotoUrls: string[];
  status: 'QUEUED' | 'VERIFIED' | 'FLAGGED' | 'REJECTED' | 'EXPORTED';
  flagReason?: string;
  fabricTxId?: string;
  buyingCentreId?: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class BatchesService {
  private readonly logger = new Logger(BatchesService.name);
  private readonly batches = new Map<string, MineralBatchRecord>();
  private sequentialCounter = 482;

  constructor(
    private readonly identityService: IdentityService,
    private readonly fabricGatewayService: FabricGatewayService,
  ) {}

  /**
   * Generates readable Batch ID format: MN-{state-code}-{year}-{sequential}
   * Example: MN-NAS-2026-000482
   */
  private generateBatchId(stateCode = 'NAS'): string {
    const year = new Date().getFullYear();
    const seqStr = String(this.sequentialCounter++).padStart(6, '0');
    return `MN-${stateCode.toUpperCase()}-${year}-${seqStr}`;
  }

  /**
   * Registers a new mineral batch, performs rule-based fraud checks, and writes proof to Fabric.
   */
  async createBatch(dto: CreateBatchDto): Promise<MineralBatchRecord> {
    const batchId = this.generateBatchId(dto.stateCode);
    const uuid = `batch_${Date.now()}`;

    // 1. Mandatory License Validation via IdentityModule exported service
    const licenseCheck = await this.identityService.validateLicense(dto.minerId);
    let initialStatus: 'QUEUED' | 'FLAGGED' = 'QUEUED';
    let flagReason: string | undefined;

    if (!licenseCheck.valid) {
      // Per ARCHITECTURE.md: Rule-based flags never auto-reject; route to regulator review
      initialStatus = 'FLAGGED';
      flagReason = `Rule Flag: ${licenseCheck.reason}`;
      this.logger.warn(`Batch ${batchId} flagged upon creation: ${flagReason}`);
    } else if (dto.estimatedWeightKg > 1000) {
      initialStatus = 'FLAGGED';
      flagReason = 'Rule Flag: Estimated weight exceeds artisanal threshold (> 1000kg)';
    }

    // 2. Compute metadata hash
    const metadataHash = Buffer.from(JSON.stringify({
      batchId,
      minerId: dto.minerId,
      mineralType: dto.mineralType,
      estimatedWeightKg: dto.estimatedWeightKg,
      gps: [dto.gpsLat, dto.gpsLng],
    })).toString('base64');

    // 3. Write immutable anchor to Fabric Ledger
    const fabricTxId = await this.fabricGatewayService.registerBatchOnChain(
      batchId,
      metadataHash,
      dto.minerId,
    );

    const record: MineralBatchRecord = {
      id: uuid,
      batchId,
      minerId: dto.minerId,
      mineralType: dto.mineralType,
      estimatedWeightKg: dto.estimatedWeightKg,
      gpsLat: dto.gpsLat,
      gpsLng: dto.gpsLng,
      sitePhotoUrls: dto.sitePhotoUrls || [],
      status: initialStatus,
      flagReason,
      fabricTxId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.batches.set(batchId, record);
    this.logger.log(`Created mineral batch ${batchId} [TxID: ${fabricTxId}]`);
    return record;
  }

  async getAllBatches(statusFilter?: string): Promise<MineralBatchRecord[]> {
    const list = Array.from(this.batches.values());
    if (statusFilter) {
      return list.filter((b) => b.status.toLowerCase() === statusFilter.toLowerCase());
    }
    return list;
  }

  async getBatchByBatchId(batchId: string): Promise<MineralBatchRecord> {
    const batch = this.batches.get(batchId);
    if (!batch) {
      throw new NotFoundException(`Mineral batch '${batchId}' not found`);
    }
    return batch;
  }

  /**
   * Approves a batch at a Buying Centre.
   * Requires unexpired license check per ARCHITECTURE.md non-negotiable.
   */
  async approveBatch(batchId: string, dto: ActionBatchDto): Promise<MineralBatchRecord> {
    const batch = await this.getBatchByBatchId(batchId);

    // Unexpired license check is non-negotiable for buying centre approval
    const licenseCheck = await this.identityService.validateLicense(batch.minerId);
    if (!licenseCheck.valid) {
      throw new BadRequestException(`Cannot approve batch: Miner license is invalid (${licenseCheck.reason})`);
    }

    const txId = await this.fabricGatewayService.recordStateTransition(
      batchId,
      'APPROVE',
      dto.officerId,
    );

    batch.status = 'VERIFIED';
    batch.verifiedWeightKg = dto.verifiedWeightKg || batch.estimatedWeightKg;
    batch.buyingCentreId = dto.buyingCentreId;
    batch.fabricTxId = txId;
    batch.updatedAt = new Date().toISOString();

    this.batches.set(batchId, batch);
    this.logger.log(`Approved batch ${batchId} at buying centre ${dto.buyingCentreId}`);
    return batch;
  }

  /**
   * Flags a batch for regulator review.
   */
  async flagBatch(batchId: string, dto: ActionBatchDto): Promise<MineralBatchRecord> {
    const batch = await this.getBatchByBatchId(batchId);
    const txId = await this.fabricGatewayService.recordStateTransition(
      batchId,
      'FLAG',
      dto.officerId,
    );

    batch.status = 'FLAGGED';
    batch.flagReason = dto.notes || 'Flagged by Buying Centre Officer';
    batch.fabricTxId = txId;
    batch.updatedAt = new Date().toISOString();

    this.batches.set(batchId, batch);
    return batch;
  }

  /**
   * Rejects a batch.
   */
  async rejectBatch(batchId: string, dto: ActionBatchDto): Promise<MineralBatchRecord> {
    const batch = await this.getBatchByBatchId(batchId);
    const txId = await this.fabricGatewayService.recordStateTransition(
      batchId,
      'REJECT',
      dto.officerId,
    );

    batch.status = 'REJECTED';
    batch.flagReason = dto.notes || 'Rejected at Buying Centre';
    batch.fabricTxId = txId;
    batch.updatedAt = new Date().toISOString();

    this.batches.set(batchId, batch);
    return batch;
  }
}
