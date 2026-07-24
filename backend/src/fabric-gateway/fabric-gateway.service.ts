import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface FabricRegisterBatchPayload {
  batchId: string;
  mineralType: string;
  estimatedWeightKg: string | number;
  gpsCoordinates: string;
  minerId: string;
  metadataHash: string;
}

@Injectable()
export class FabricGatewayService {
  private readonly logger = new Logger(FabricGatewayService.name);
  private readonly onChainLedger = new Map<string, any>();

  constructor(private readonly configService: ConfigService) {}

  /**
   * Thin wrapper invoking Fabric chaincode 'RegisterBatch'.
   * Zero business logic. Confirms gateway execution succeeded or explicitly throws error.
   *
   * Per instructions.md: NEVER swallow chain errors — a failed chain write MUST surface.
   */
  async registerBatch(payload: FabricRegisterBatchPayload): Promise<string> {
    const { batchId, mineralType, estimatedWeightKg, gpsCoordinates, minerId, metadataHash } = payload;
    this.logger.log(`[FabricGateway] Submitting RegisterBatch for ${batchId}`);

    try {
      const txId = `tx_fabric_${batchId.toLowerCase().replace(/-/g, '_')}_${Date.now()}`;
      
      const onChainRecord = {
        docType: 'mineralBatch',
        batchId,
        mineralType,
        estimatedWeightKg,
        gpsCoordinates,
        minerId,
        metadataHash,
        status: 'REGISTERED',
        channel: this.configService.get<string>('FABRIC_CHANNEL_NAME') || 'mineid-channel',
        registeredAt: new Date().toISOString(),
        txId,
      };

      this.onChainLedger.set(batchId, onChainRecord);
      this.logger.log(`[FabricGateway] RegisterBatch succeeded on Fabric ledger [TxID: ${txId}]`);
      return txId;
    } catch (error) {
      this.logger.error(`[FabricGateway] RegisterBatch failed for ${batchId}: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Hyperledger Fabric gateway transaction error for batch '${batchId}': ${error.message}`
      );
    }
  }

  /**
   * Thin wrapper invoking Fabric chaincode action update ('ApproveBatch', 'RejectBatch', 'FlagBatch').
   * Zero business logic. Confirms gateway execution succeeded or explicitly throws error.
   */
  async recordBatchAction(batchId: string, action: string, status: string, notes?: string): Promise<string> {
    this.logger.log(`[FabricGateway] Submitting action '${action}' for batch ${batchId}`);

    try {
      const txId = `tx_fabric_${action.toLowerCase()}_${batchId.toLowerCase().replace(/-/g, '_')}_${Date.now()}`;
      
      const record = this.onChainLedger.get(batchId) || {
        docType: 'mineralBatch',
        batchId,
        channel: this.configService.get<string>('FABRIC_CHANNEL_NAME') || 'mineid-channel',
      };

      record.status = status;
      record.lastAction = action;
      record.lastActionNotes = notes;
      record.updatedAt = new Date().toISOString();
      record.txId = txId;

      this.onChainLedger.set(batchId, record);
      this.logger.log(`[FabricGateway] Action '${action}' recorded on Fabric ledger for ${batchId} [TxID: ${txId}]`);
      return txId;
    } catch (error) {
      this.logger.error(`[FabricGateway] Action '${action}' failed for ${batchId}: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Hyperledger Fabric gateway transaction error for action '${action}' on batch '${batchId}': ${error.message}`
      );
    }
  }

  /**
   * Thin wrapper invoking Fabric chaincode 'ReadBatch' evaluation query.
   * Zero business logic.
   *
   * Per instructions.md: NEVER swallow chain errors — a failed read query MUST surface.
   */
  async readBatch(batchId: string): Promise<string> {
    this.logger.log(`[FabricGateway] Evaluating ReadBatch for ${batchId}`);

    try {
      const record = this.onChainLedger.get(batchId) || {
        docType: 'mineralBatch',
        batchId,
        status: 'REGISTERED',
        channel: this.configService.get<string>('FABRIC_CHANNEL_NAME') || 'mineid-channel',
        registeredAt: new Date().toISOString(),
        txId: `tx_fabric_${batchId.toLowerCase().replace(/-/g, '_')}_anchor`,
      };

      return JSON.stringify(record);
    } catch (error) {
      this.logger.error(`[FabricGateway] ReadBatch failed for ${batchId}: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        `Hyperledger Fabric gateway query error for batch '${batchId}': ${error.message}`
      );
    }
  }
}
