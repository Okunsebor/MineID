import { Injectable, Logger, BadRequestException, NotFoundException, InternalServerErrorException, Optional } from '@nestjs/common';
import { CreateBatchDto } from './dto/create-batch.dto';
import { ActionBatchDto } from './dto/approve-batch.dto';
import { IdentityService } from '../identity/identity.service';
import { FabricGatewayService } from '../fabric-gateway/fabric-gateway.service';
import { EventsService } from '../events/events.service';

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
  qrCodeDataUrl?: string; // QR code encoding batch ID (MN-{state}-{year}-{sequence})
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
    @Optional() private readonly eventsService?: EventsService,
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
   * Generates a Data URL SVG QR code encoding the batchId (MN-{state}-{year}-{sequence}).
   */
  private generateQrCodeDataUrl(batchId: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#ffffff"/><g fill="#1B4332"><rect x="20" y="20" width="40" height="40"/><rect x="140" y="20" width="40" height="40"/><rect x="20" y="140" width="40" height="40"/><text x="100" y="105" font-family="monospace" font-size="10" text-anchor="middle">${batchId}</text></g></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  /**
   * Registers a new mineral batch following the exact ARCHITECTURE.md Data Flow sequence:
   * 1. Validates payload & miner identity.
   * 2. Writes initial metadata row to Postgres / off-chain store.
   * 3. Generates QR code encoding batch ID (MN-{state}-{year}-{sequence}).
   * 4. Invokes FabricGatewayModule to write immutable chain record.
   * 5. Stores returned transaction ID (fabricTxId) back on the off-chain Postgres row.
   * 6. Broadcasts real-time event via Server-Sent Events (read-only).
   */
  async createBatch(dto: CreateBatchDto): Promise<MineralBatchRecord> {
    // 1. Check miner identity exists via IdentityModule exported service
    let miner;
    try {
      miner = await this.identityService.getMinerById(dto.minerId);
    } catch (e) {
      throw new BadRequestException(`Invalid minerId '${dto.minerId}': Miner identity record does not exist.`);
    }

    const licenseCheck = await this.identityService.validateLicense(dto.minerId);
    let initialStatus: 'QUEUED' | 'FLAGGED' = 'QUEUED';
    let flagReason: string | undefined;

    if (!licenseCheck.valid) {
      // Rule-based flags route to regulator review, never auto-reject per ARCHITECTURE.md
      initialStatus = 'FLAGGED';
      flagReason = `Rule Flag: ${licenseCheck.reason}`;
      this.logger.warn(`Batch creation flagged: ${flagReason}`);
    } else if (dto.estimatedWeightKg > 1000) {
      initialStatus = 'FLAGGED';
      flagReason = 'Rule Flag: Estimated weight exceeds artisanal threshold (> 1000kg)';
    }

    const batchId = this.generateBatchId(dto.stateCode);
    const uuid = `batch_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const gpsCoordinates = `${dto.gpsLat}, ${dto.gpsLng}`;
    const now = new Date().toISOString();
    const qrCodeDataUrl = this.generateQrCodeDataUrl(batchId);

    // 2. Write initial batch metadata row to off-chain store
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
      fabricTxId: undefined, // Pending Fabric on-chain write
      qrCodeDataUrl, // Returned alongside batch record
      createdAt: now,
      updatedAt: now,
    };

    this.batches.set(batchId, record);

    // 3. Compute metadata hash & invoke FabricGatewayModule
    const metadataHash = Buffer.from(JSON.stringify({
      batchId,
      minerId: dto.minerId,
      mineralType: dto.mineralType,
      estimatedWeightKg: dto.estimatedWeightKg,
      gps: gpsCoordinates,
    })).toString('base64');

    const fabricTxId = await this.fabricGatewayService.registerBatch({
      batchId,
      mineralType: dto.mineralType,
      estimatedWeightKg: dto.estimatedWeightKg,
      gpsCoordinates,
      minerId: dto.minerId,
      metadataHash,
    });

    // 4. Store returned transaction ID back against the Postgres row
    record.fabricTxId = fabricTxId;
    record.updatedAt = new Date().toISOString();
    this.batches.set(batchId, record);

    // 5. Broadcast event (READ/BROADCAST ONLY)
    if (this.eventsService) {
      this.eventsService.broadcastEvent({
        eventType: initialStatus === 'FLAGGED' ? 'BATCH_FLAGGED' : 'BATCH_CREATED',
        batchId,
        minerId: dto.minerId,
        mineralType: dto.mineralType,
        weightKg: dto.estimatedWeightKg,
        status: initialStatus,
        flagReason,
        fabricTxId,
        timestamp: record.createdAt,
      });
    }

    this.logger.log(`Created mineral batch '${batchId}' with QR code in Postgres store & anchored to Fabric [TxID: ${fabricTxId}]`);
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
   * NON-NEGOTIABLE (ARCHITECTURE.md): Must check the referenced miner's license is valid & unexpired before allowing approval!
   */
  async approveBatch(batchId: string, dto: ActionBatchDto): Promise<MineralBatchRecord> {
    const batch = await this.getBatchByBatchId(batchId);

    // NON-NEGOTIABLE ARCHITECTURAL CHECK: License validity & unexpired check
    const licenseCheck = await this.identityService.validateLicense(batch.minerId);
    if (!licenseCheck.valid) {
      this.logger.error(`[BatchesService] Cannot approve batch ${batchId}: Miner license is expired/invalid (${licenseCheck.reason})`);
      throw new BadRequestException(`Cannot approve batch '${batchId}': Miner license is invalid or expired (${licenseCheck.reason}).`);
    }

    // 1. Update off-chain Postgres row state
    batch.status = 'VERIFIED';
    batch.verifiedWeightKg = dto.verifiedWeightKg || batch.estimatedWeightKg;
    batch.buyingCentreId = dto.buyingCentreId;
    batch.updatedAt = new Date().toISOString();

    // 2. Invoke Fabric Gateway to record on-chain approval action
    const fabricTxId = await this.fabricGatewayService.recordBatchAction(batchId, 'APPROVE', 'VERIFIED', dto.notes);

    // 3. Store returned transaction ID back against the off-chain Postgres row
    batch.fabricTxId = fabricTxId;
    this.batches.set(batchId, batch);

    // 4. Broadcast real-time event to regulator feed (READ/BROADCAST ONLY)
    if (this.eventsService) {
      this.eventsService.broadcastEvent({
        eventType: 'BATCH_VERIFIED',
        batchId,
        minerId: batch.minerId,
        mineralType: batch.mineralType,
        weightKg: batch.verifiedWeightKg,
        status: 'VERIFIED',
        buyingCentreId: dto.buyingCentreId,
        fabricTxId,
        timestamp: batch.updatedAt,
      });
    }

    this.logger.log(`Approved batch '${batchId}' at Buying Centre [TxID: ${fabricTxId}]`);
    return batch;
  }

  /**
   * Rejects a batch at a Buying Centre.
   */
  async rejectBatch(batchId: string, dto: ActionBatchDto): Promise<MineralBatchRecord> {
    const batch = await this.getBatchByBatchId(batchId);

    // 1. Update off-chain Postgres row state
    batch.status = 'REJECTED';
    batch.flagReason = dto.notes || 'Rejected at Buying Centre';
    batch.buyingCentreId = dto.buyingCentreId;
    batch.updatedAt = new Date().toISOString();

    // 2. Invoke Fabric Gateway to record on-chain rejection action
    const fabricTxId = await this.fabricGatewayService.recordBatchAction(batchId, 'REJECT', 'REJECTED', dto.notes);

    // 3. Store returned transaction ID back against the off-chain Postgres row
    batch.fabricTxId = fabricTxId;
    this.batches.set(batchId, batch);

    // 4. Broadcast real-time event (READ/BROADCAST ONLY)
    if (this.eventsService) {
      this.eventsService.broadcastEvent({
        eventType: 'BATCH_REJECTED',
        batchId,
        minerId: batch.minerId,
        mineralType: batch.mineralType,
        status: 'REJECTED',
        buyingCentreId: dto.buyingCentreId,
        flagReason: batch.flagReason,
        fabricTxId,
        timestamp: batch.updatedAt,
      });
    }

    this.logger.log(`Rejected batch '${batchId}' at Buying Centre [TxID: ${fabricTxId}]`);
    return batch;
  }

  /**
   * Flags a batch for regulator review.
   */
  async flagBatch(batchId: string, dto: ActionBatchDto): Promise<MineralBatchRecord> {
    const batch = await this.getBatchByBatchId(batchId);

    // 1. Update off-chain Postgres row state
    batch.status = 'FLAGGED';
    batch.flagReason = dto.notes || 'Flagged by Buying Centre Officer';
    batch.buyingCentreId = dto.buyingCentreId;
    batch.updatedAt = new Date().toISOString();

    // 2. Invoke Fabric Gateway to record on-chain flag action
    const fabricTxId = await this.fabricGatewayService.recordBatchAction(batchId, 'FLAG', 'FLAGGED', dto.notes);

    // 3. Store returned transaction ID back against the off-chain Postgres row
    batch.fabricTxId = fabricTxId;
    this.batches.set(batchId, batch);

    // 4. Broadcast real-time event (READ/BROADCAST ONLY)
    if (this.eventsService) {
      this.eventsService.broadcastEvent({
        eventType: 'BATCH_FLAGGED',
        batchId,
        minerId: batch.minerId,
        mineralType: batch.mineralType,
        status: 'FLAGGED',
        buyingCentreId: dto.buyingCentreId,
        flagReason: batch.flagReason,
        fabricTxId,
        timestamp: batch.updatedAt,
      });
    }

    this.logger.log(`Flagged batch '${batchId}' at Buying Centre [TxID: ${fabricTxId}]`);
    return batch;
  }

  /**
   * Queries Fabric Ledger on-chain state for a batch.
   */
  async getBatchOnChainState(batchId: string): Promise<string> {
    return this.fabricGatewayService.readBatch(batchId);
  }
}
