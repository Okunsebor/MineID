import { Injectable, Logger } from '@nestjs/common';

export interface EvaluationBatchInput {
  batchId?: string;
  mineralType: string;
  estimatedWeightKg: number;
  gpsLat: number;
  gpsLng: number;
  minerLicenseExpiryDate?: string; // YYYY-MM-DD
  createdAt?: string; // ISO String
}

export interface ExistingBatchRecord {
  batchId: string;
  gpsLat: number;
  gpsLng: number;
  createdAt: string;
}

export interface RuleEvaluationResult {
  isFlagged: boolean;
  flagRulesTriggered: string[];
  reasons: string[];
}

@Injectable()
export class FlagEngineService {
  private readonly logger = new Logger(FlagEngineService.name);

  // Expected weight ranges (kg) for artisanal mineral commodities
  private readonly weightRanges: Record<string, { min: number; max: number }> = {
    'Tantalite Ore': { min: 10, max: 1000 },
    'Tantalite Ore (30%+ Ta2O5)': { min: 10, max: 1000 },
    'Lithium Ore': { min: 50, max: 2500 },
    'Lithium (Spodumene)': { min: 50, max: 2500 },
    'Gold Ore': { min: 0.5, max: 250 },
    'Lead/Zinc Ore': { min: 20, max: 1500 },
    'Columbite Ore': { min: 10, max: 1000 },
  };

  /**
   * Evaluates a mineral batch payload against three rule-based fraud detection heuristics:
   * 1. Weight outside expected range for commodity type.
   * 2. License expiring within transaction window (30 days).
   * 3. Duplicate GPS coordinates + timestamp (within 5 minutes) across separate batches.
   *
   * Note: Intentionally rule-based for the pilot, NOT ML per instructions.md.
   */
  evaluateBatch(
    batch: EvaluationBatchInput,
    existingBatches: ExistingBatchRecord[] = [],
    windowDays: number = 30,
    timeWindowMinutes: number = 5,
  ): RuleEvaluationResult {
    const triggeredRules: string[] = [];
    const reasons: string[] = [];

    // -------------------------------------------------------------------------
    // RULE 1: Weight outside expected range for mineral type
    // -------------------------------------------------------------------------
    const range = this.getWeightRange(batch.mineralType);
    if (batch.estimatedWeightKg < range.min || batch.estimatedWeightKg > range.max) {
      const ruleCode = 'WEIGHT_OUT_OF_RANGE';
      const reason = `Weight ${batch.estimatedWeightKg}kg is outside the expected artisanal range [${range.min}-${range.max}kg] for ${batch.mineralType}`;
      triggeredRules.push(ruleCode);
      reasons.push(reason);
      this.logger.warn(`[FlagEngine] ${ruleCode} triggered: ${reason}`);
    }

    // -------------------------------------------------------------------------
    // RULE 2: License expiring within batch's transaction window (30 days)
    // -------------------------------------------------------------------------
    if (batch.minerLicenseExpiryDate) {
      const expiryDate = new Date(batch.minerLicenseExpiryDate);
      const now = batch.createdAt ? new Date(batch.createdAt) : new Date();
      const windowDeadline = new Date(now.getTime() + windowDays * 24 * 60 * 60 * 1000);

      if (expiryDate.getTime() < now.getTime()) {
        const ruleCode = 'LICENSE_EXPIRED';
        const reason = `Miner license expired on ${batch.minerLicenseExpiryDate}`;
        triggeredRules.push(ruleCode);
        reasons.push(reason);
        this.logger.warn(`[FlagEngine] ${ruleCode} triggered: ${reason}`);
      } else if (expiryDate.getTime() <= windowDeadline.getTime()) {
        const ruleCode = 'LICENSE_EXPIRING_SOON';
        const reason = `Miner license expires on ${batch.minerLicenseExpiryDate}, which is within the ${windowDays}-day transaction window`;
        triggeredRules.push(ruleCode);
        reasons.push(reason);
        this.logger.warn(`[FlagEngine] ${ruleCode} triggered: ${reason}`);
      }
    }

    // -------------------------------------------------------------------------
    // RULE 3: Duplicate GPS coordinates + timestamp across separate batches
    // -------------------------------------------------------------------------
    const currentTimestamp = batch.createdAt ? new Date(batch.createdAt).getTime() : Date.now();
    const timeWindowMs = timeWindowMinutes * 60 * 1000;

    for (const other of existingBatches) {
      if (batch.batchId && other.batchId === batch.batchId) continue;

      const otherTimestamp = new Date(other.createdAt).getTime();
      const timeDiffMs = Math.abs(currentTimestamp - otherTimestamp);

      // Check GPS coordinate proximity (within ~11 meters / 0.0001 decimal degrees)
      const latDiff = Math.abs(batch.gpsLat - other.gpsLat);
      const lngDiff = Math.abs(batch.gpsLng - other.gpsLng);
      const isDuplicateGps = latDiff < 0.0001 && lngDiff < 0.0001;

      if (isDuplicateGps && timeDiffMs <= timeWindowMs) {
        const ruleCode = 'DUPLICATE_GPS_TIMESTAMP';
        const reason = `Duplicate extraction attempt at GPS (${batch.gpsLat}, ${batch.gpsLng}) within ${Math.round(timeDiffMs / 1000)}s of batch '${other.batchId}'`;
        triggeredRules.push(ruleCode);
        reasons.push(reason);
        this.logger.warn(`[FlagEngine] ${ruleCode} triggered: ${reason}`);
        break; // Trigger once for match
      }
    }

    return {
      isFlagged: triggeredRules.length > 0,
      flagRulesTriggered: triggeredRules,
      reasons,
    };
  }

  private getWeightRange(mineralType: string): { min: number; max: number } {
    for (const key of Object.keys(this.weightRanges)) {
      if (mineralType.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(mineralType.toLowerCase())) {
        return this.weightRanges[key];
      }
    }
    return { min: 1, max: 2000 }; // Default fallback threshold
  }
}
