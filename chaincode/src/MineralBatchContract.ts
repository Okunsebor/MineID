import { Context, Contract, Info, Returns, Transaction } from 'fabric-contract-api';

export interface MineralBatchChainState {
  docType: string;
  batchId: string;
  minerId: string;
  metadataHash: string;
  status: 'REGISTERED' | 'VERIFIED' | 'FLAGGED' | 'REJECTED' | 'CERTIFIED';
  registeredAt: string;
  updatedAt: string;
  txId: string;
}

@Info({ title: 'MineralBatchContract', description: 'MineID Fabric Smart Contract for Mineral Batch Traceability' })
export class MineralBatchContract extends Contract {

  /**
   * Initializes contract state (optional ledger setup).
   */
  @Transaction()
  public async InitLedger(ctx: Context): Promise<void> {
    console.log('MineID MineralBatchContract initialized');
  }

  /**
   * Registers a new mineral batch on-chain with immutable metadata hash.
   */
  @Transaction()
  public async RegisterBatch(
    ctx: Context,
    batchId: string,
    metadataHash: string,
    minerId: string
  ): Promise<string> {
    const exists = await this.BatchExists(ctx, batchId);
    if (exists) {
      throw new Error(`The mineral batch ${batchId} already exists on the ledger.`);
    }

    const txId = ctx.stub.getTxID();
    const timestamp = new Date(ctx.stub.getTxTimestamp().seconds.low * 1000).toISOString();

    const batchState: MineralBatchChainState = {
      docType: 'mineralBatch',
      batchId,
      minerId,
      metadataHash,
      status: 'REGISTERED',
      registeredAt: timestamp,
      updatedAt: timestamp,
      txId,
    };

    await ctx.stub.putState(batchId, Buffer.from(JSON.stringify(batchState)));
    return txId;
  }

  /**
   * Reads a mineral batch state back by Batch ID.
   */
  @Transaction(false)
  @Returns('string')
  public async ReadBatch(ctx: Context, batchId: string): Promise<string> {
    const batchBytes = await ctx.stub.getState(batchId);
    if (!batchBytes || batchBytes.length === 0) {
      throw new Error(`Batch ${batchId} does not exist on the ledger.`);
    }
    return batchBytes.toString();
  }

  /**
   * Approves a transaction state at a buying centre.
   */
  @Transaction()
  public async ApproveTransaction(ctx: Context, batchId: string, verifiedWeight: string): Promise<void> {
    const batchJson = await this.ReadBatch(ctx, batchId);
    const batch: MineralBatchChainState = JSON.parse(batchJson);

    batch.status = 'VERIFIED';
    batch.updatedAt = new Date().toISOString();
    batch.txId = ctx.stub.getTxID();

    await ctx.stub.putState(batchId, Buffer.from(JSON.stringify(batch)));
  }

  /**
   * Flags a batch on-chain for regulator investigation.
   */
  @Transaction()
  public async FlagBatch(ctx: Context, batchId: string, flagReason: string): Promise<void> {
    const batchJson = await this.ReadBatch(ctx, batchId);
    const batch: MineralBatchChainState = JSON.parse(batchJson);

    batch.status = 'FLAGGED';
    batch.updatedAt = new Date().toISOString();
    batch.txId = ctx.stub.getTxID();

    await ctx.stub.putState(batchId, Buffer.from(JSON.stringify(batch)));
  }

  /**
   * Issues export certificate for a batch.
   */
  @Transaction()
  public async IssueCertificate(ctx: Context, batchId: string): Promise<void> {
    const batchJson = await this.ReadBatch(ctx, batchId);
    const batch: MineralBatchChainState = JSON.parse(batchJson);

    batch.status = 'CERTIFIED';
    batch.updatedAt = new Date().toISOString();
    batch.txId = ctx.stub.getTxID();

    await ctx.stub.putState(batchId, Buffer.from(JSON.stringify(batch)));
  }

  /**
   * Helper function checking batch existence on state ledger.
   */
  @Transaction(false)
  public async BatchExists(ctx: Context, batchId: string): Promise<boolean> {
    const batchBytes = await ctx.stub.getState(batchId);
    return batchBytes && batchBytes.length > 0;
  }
}
