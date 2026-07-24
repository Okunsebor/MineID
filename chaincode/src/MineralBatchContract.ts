import { Context, Contract, Info, Transaction } from 'fabric-contract-api';

export interface MineralBatchChainRecord {
  docType: string;
  batchId: string;
  mineralType: string;
  estimatedWeightKg: number;
  gpsCoordinates: string;
  minerId: string;
  metadataHash: string;
  status: string;
  registeredAt: string;
  txId: string;
}

@Info({
  title: 'MineralBatchContract',
  description: 'MineID Fabric Smart Contract for Digital Mineral Traceability in Nasarawa State',
})
export class MineralBatchContract extends Contract {

  /**
   * RegisterBatch — Accepts batch metadata (mineral type, weight, GPS, miner identity reference, full payload hash)
   * and writes an immutable record to the Fabric ledger state, returning the transaction ID.
   *
   * @param ctx Fabric transaction context
   * @param batchId Unique Batch ID (e.g. MN-NAS-2026-000482)
   * @param mineralType Mineral type (e.g. Tantalite, Lithium, Cassiterite)
   * @param estimatedWeightKg Weight in Kilograms (string representation for Fabric contract API)
   * @param gpsCoordinates Coordinates string (lat, lng)
   * @param minerId Miner identity reference
   * @param metadataHash Hash of the full batch metadata payload for tamper-proof verification
   * @returns Transaction ID (txId)
   */
  @Transaction()
  public async RegisterBatch(
    ctx: Context,
    batchId: string,
    mineralType: string,
    estimatedWeightKg: string,
    gpsCoordinates: string,
    minerId: string,
    metadataHash: string,
  ): Promise<string> {
    if (!batchId || !mineralType || !minerId || !metadataHash) {
      throw new Error('Invalid argument: batchId, mineralType, minerId, and metadataHash are required.');
    }

    // Check if batch already exists on ledger
    const existingBytes = await ctx.stub.getState(batchId);
    if (existingBytes && existingBytes.length > 0) {
      throw new Error(`Batch record with ID '${batchId}' already exists on the ledger.`);
    }

    const txId = ctx.stub.getTxID();
    const timestampSec = ctx.stub.getTxTimestamp()?.seconds?.low || Math.floor(Date.now() / 1000);
    const registeredAt = new Date(timestampSec * 1000).toISOString();
    const parsedWeight = parseFloat(estimatedWeightKg);

    const record: MineralBatchChainRecord = {
      docType: 'mineralBatch',
      batchId,
      mineralType,
      estimatedWeightKg: isNaN(parsedWeight) ? 0 : parsedWeight,
      gpsCoordinates,
      minerId,
      metadataHash,
      status: 'REGISTERED',
      registeredAt,
      txId,
    };

    // Write immutable state to Hyperledger Fabric state database
    await ctx.stub.putState(batchId, Buffer.from(JSON.stringify(record)));

    // Emit event for downstream backend listeners
    ctx.stub.setEvent('RegisterBatch', Buffer.from(JSON.stringify({ batchId, txId, minerId })));

    return txId;
  }

  /**
   * ReadBatch — Read-only evaluation query that retrieves a stored batch record by Batch ID from the ledger state.
   * Returns the stored record string including the original registration transaction ID (txId).
   *
   * @param ctx Fabric transaction context
   * @param batchId Unique Batch ID (e.g. MN-NAS-2026-000482)
   * @returns JSON string of the stored MineralBatchChainRecord
   */
  @Transaction(false)
  public async ReadBatch(ctx: Context, batchId: string): Promise<string> {
    if (!batchId) {
      throw new Error('Invalid argument: batchId is required.');
    }

    const batchBytes = await ctx.stub.getState(batchId);
    if (!batchBytes || batchBytes.length === 0) {
      throw new Error(`Batch record with ID '${batchId}' does not exist on the ledger.`);
    }

    return Buffer.from(batchBytes).toString('utf8');
  }
}
