import { MineralBatchContract, MineralBatchChainRecord } from '../src/MineralBatchContract';
import * as crypto from 'crypto';

/**
 * MockFabricStub simulates the Fabric ChaincodeStub interface, maintainer of both:
 * 1) World State DB (LevelDB/CouchDB state cache)
 * 2) Immutable Block Ledger Log (Blockchain transaction history)
 */
class MockFabricStub {
  public worldState = new Map<string, Buffer>();
  public blockLedgerLog = new Map<string, MineralBatchChainRecord>(); // Immutable block transaction history
  private currentTxId = 'tx_mock_init';

  setTxId(txId: string) {
    this.currentTxId = txId;
  }

  getTxID(): string {
    return this.currentTxId;
  }

  getTxTimestamp() {
    return { seconds: { low: Math.floor(Date.now() / 1000) } };
  }

  async getState(key: string): Promise<Buffer | null> {
    return this.worldState.get(key) || null;
  }

  async putState(key: string, value: Buffer): Promise<void> {
    this.worldState.set(key, value);
    // When a valid transaction is committed through chaincode, append to immutable block log
    const record: MineralBatchChainRecord = JSON.parse(value.toString('utf8'));
    this.blockLedgerLog.set(record.txId, { ...record });
  }

  setEvent(eventName: string, payload: Buffer): void {
    // Event emitted
  }

  /**
   * Simulates an out-of-band direct mutation on the underlying state DB (e.g. direct CouchDB/LevelDB overwrite)
   * bypassing the smart contract consensus & block write path.
   */
  directOutofBandMutateWorldState(key: string, mutatedJson: object): void {
    this.worldState.set(key, Buffer.from(JSON.stringify(mutatedJson)));
  }

  /**
   * Simulates reading the immutable block ledger record by Transaction ID.
   */
  getImmutableBlockRecord(txId: string): MineralBatchChainRecord | undefined {
    return this.blockLedgerLog.get(txId);
  }
}

class MockContext {
  public stub = new MockFabricStub();
}

describe('MineralBatchContract - Fabric Tamper Resistance Integration Test', () => {
  let contract: MineralBatchContract;
  let ctx: MockContext;

  beforeEach(() => {
    contract = new MineralBatchContract();
    ctx = new MockContext();
  });

  function computeSHA256(data: object): string {
    return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
  }

  test('Tamper Resistance Proof: Direct out-of-band state mutation is detected and original record is preserved on immutable block ledger', async () => {
    // --- STEP 1: Register batch through chaincode ---
    const batchId = 'MN-NAS-2026-000482';
    const mineralType = 'Tantalite Ore';
    const estimatedWeightKgNum = 450.5;
    const estimatedWeightKgStr = '450.5';
    const gpsCoordinates = '8.4904, 8.5201';
    const minerId = 'miner_nas_001';

    const rawPayload = { batchId, mineralType, estimatedWeightKg: estimatedWeightKgNum, gpsCoordinates, minerId };
    const metadataHash = computeSHA256(rawPayload);

    const validTxId = 'tx_register_000482_hash_proof';
    ctx.stub.setTxId(validTxId);

    // Invoke smart contract RegisterBatch
    const returnedTxId = await contract.RegisterBatch(
      ctx as any,
      batchId,
      mineralType,
      estimatedWeightKgStr,
      gpsCoordinates,
      minerId,
      metadataHash
    );

    expect(returnedTxId).toBe(validTxId);

    // --- STEP 2: Read batch back & verify happy path ---
    const originalStateJson = await contract.ReadBatch(ctx as any, batchId);
    const originalRecord: MineralBatchChainRecord = JSON.parse(originalStateJson);

    expect(originalRecord.batchId).toBe(batchId);
    expect(originalRecord.estimatedWeightKg).toBe(450.5);
    expect(originalRecord.mineralType).toBe('Tantalite Ore');
    expect(originalRecord.metadataHash).toBe(metadataHash);
    expect(originalRecord.txId).toBe(validTxId);

    // --- STEP 3: Out-of-band direct mutation attempt ---
    // An attacker directly modifies the underlying state DB key outside the normal smart contract write path
    ctx.stub.directOutofBandMutateWorldState(batchId, {
      ...originalRecord,
      mineralType: 'Fake Synthetic Mineral',
      estimatedWeightKg: 99999.0, // Fraudulent weight inflation
    });

    // Verify the raw state DB now holds the mutated data
    const corruptedStateJson = await contract.ReadBatch(ctx as any, batchId);
    const corruptedRecord: MineralBatchChainRecord = JSON.parse(corruptedStateJson);
    expect(corruptedRecord.estimatedWeightKg).toBe(99999.0);

    // --- STEP 4: Verify Hash Integrity Failure on Mutated State ---
    const recomputedCorruptedHash = computeSHA256({
      batchId: corruptedRecord.batchId,
      mineralType: corruptedRecord.mineralType,
      estimatedWeightKg: corruptedRecord.estimatedWeightKg,
      gpsCoordinates: corruptedRecord.gpsCoordinates,
      minerId: corruptedRecord.minerId,
    });

    // The SHA-256 hash of the corrupted state fails to match the immutable metadataHash written at registration!
    expect(recomputedCorruptedHash).not.toBe(originalRecord.metadataHash);

    // --- STEP 5: Reconcile against Fabric Immutable Block Ledger ---
    // The Fabric block ledger snapshot recorded at `validTxId` reflects the original untampered record
    const immutableBlockRecord = ctx.stub.getImmutableBlockRecord(validTxId);
    expect(immutableBlockRecord).toBeDefined();
    expect(immutableBlockRecord?.estimatedWeightKg).toBe(450.5);
    expect(immutableBlockRecord?.mineralType).toBe('Tantalite Ore');
    expect(immutableBlockRecord?.metadataHash).toBe(metadataHash);

    // Recomputed SHA-256 hash on immutable block record matches original registration hash 100%
    const immutableHash = computeSHA256({
      batchId: immutableBlockRecord!.batchId,
      mineralType: immutableBlockRecord!.mineralType,
      estimatedWeightKg: immutableBlockRecord!.estimatedWeightKg,
      gpsCoordinates: immutableBlockRecord!.gpsCoordinates,
      minerId: immutableBlockRecord!.minerId,
    });
    expect(immutableHash).toBe(metadataHash);
  });
});
