import { FlagEngineService, EvaluationBatchInput, ExistingBatchRecord } from './flag-engine.service';

describe('FlagEngineService — Rule-Based Heuristic Evaluation Unit Tests', () => {
  let flagEngine: FlagEngineService;

  beforeEach(() => {
    flagEngine = new FlagEngineService();
  });

  // ---------------------------------------------------------------------------
  // RULE 1 UNIT TEST: Weight outside expected range for mineral type
  // ---------------------------------------------------------------------------
  describe('Rule 1: Weight Outside Expected Range', () => {
    it('should flag batch when estimated weight exceeds artisanal threshold (>1000kg for Tantalite Ore)', () => {
      const input: EvaluationBatchInput = {
        mineralType: 'Tantalite Ore (30%+ Ta2O5)',
        estimatedWeightKg: 5000.0, // Exceeds 1000kg max
        gpsLat: 8.4904,
        gpsLng: 8.5201,
        minerLicenseExpiryDate: '2029-12-31',
      };

      const result = flagEngine.evaluateBatch(input);

      expect(result.isFlagged).toBe(true);
      expect(result.flagRulesTriggered).toContain('WEIGHT_OUT_OF_RANGE');
      expect(result.reasons[0]).toContain('Weight 5000kg is outside the expected artisanal range');
    });

    it('should flag batch when estimated weight is below minimum threshold (<10kg for Tantalite Ore)', () => {
      const input: EvaluationBatchInput = {
        mineralType: 'Tantalite Ore',
        estimatedWeightKg: 2.0, // Below 10kg min
        gpsLat: 8.4904,
        gpsLng: 8.5201,
        minerLicenseExpiryDate: '2029-12-31',
      };

      const result = flagEngine.evaluateBatch(input);

      expect(result.isFlagged).toBe(true);
      expect(result.flagRulesTriggered).toContain('WEIGHT_OUT_OF_RANGE');
    });
  });

  // ---------------------------------------------------------------------------
  // RULE 2 UNIT TEST: License expiring within transaction window (30 days)
  // ---------------------------------------------------------------------------
  describe('Rule 2: License Expiring Within Transaction Window', () => {
    it('should flag batch when miner license expires within the 30-day transaction window', () => {
      const now = new Date('2026-07-24T00:00:00Z');
      const expiringDateStr = '2026-08-05'; // 12 days away (within 30-day window)

      const input: EvaluationBatchInput = {
        mineralType: 'Tantalite Ore',
        estimatedWeightKg: 400.0,
        gpsLat: 8.4904,
        gpsLng: 8.5201,
        minerLicenseExpiryDate: expiringDateStr,
        createdAt: now.toISOString(),
      };

      const result = flagEngine.evaluateBatch(input);

      expect(result.isFlagged).toBe(true);
      expect(result.flagRulesTriggered).toContain('LICENSE_EXPIRING_SOON');
      expect(result.reasons[0]).toContain('expires on 2026-08-05, which is within the 30-day transaction window');
    });

    it('should NOT flag batch when miner license expires far in the future (>30 days)', () => {
      const now = new Date('2026-07-24T00:00:00Z');
      const validDateStr = '2028-12-31';

      const input: EvaluationBatchInput = {
        mineralType: 'Tantalite Ore',
        estimatedWeightKg: 400.0,
        gpsLat: 8.4904,
        gpsLng: 8.5201,
        minerLicenseExpiryDate: validDateStr,
        createdAt: now.toISOString(),
      };

      const result = flagEngine.evaluateBatch(input);

      expect(result.flagRulesTriggered).not.toContain('LICENSE_EXPIRING_SOON');
    });
  });

  // ---------------------------------------------------------------------------
  // RULE 3 UNIT TEST: Duplicate GPS coordinates + timestamp across separate batches
  // ---------------------------------------------------------------------------
  describe('Rule 3: Duplicate GPS Coordinates + Timestamp', () => {
    it('should flag batch when another batch exists with identical GPS coordinates within 5 minutes', () => {
      const baseTime = new Date('2026-07-24T10:00:00Z');
      const recentTime = new Date('2026-07-24T10:02:30Z'); // 2.5 minutes later

      const existingBatches: ExistingBatchRecord[] = [
        {
          batchId: 'MN-NAS-2026-000100',
          gpsLat: 8.4904,
          gpsLng: 8.5201,
          createdAt: baseTime.toISOString(),
        },
      ];

      const input: EvaluationBatchInput = {
        batchId: 'MN-NAS-2026-000101',
        mineralType: 'Tantalite Ore',
        estimatedWeightKg: 350.0,
        gpsLat: 8.4904, // Identical GPS
        gpsLng: 8.5201,
        minerLicenseExpiryDate: '2029-12-31',
        createdAt: recentTime.toISOString(),
      };

      const result = flagEngine.evaluateBatch(input, existingBatches);

      expect(result.isFlagged).toBe(true);
      expect(result.flagRulesTriggered).toContain('DUPLICATE_GPS_TIMESTAMP');
      expect(result.reasons[0]).toContain("Duplicate extraction attempt at GPS (8.4904, 8.5201) within 150s of batch 'MN-NAS-2026-000100'");
    });

    it('should NOT flag batch if GPS coordinates match but timestamp difference exceeds 5 minutes', () => {
      const baseTime = new Date('2026-07-24T08:00:00Z');
      const laterTime = new Date('2026-07-24T10:00:00Z'); // 2 hours later

      const existingBatches: ExistingBatchRecord[] = [
        {
          batchId: 'MN-NAS-2026-000100',
          gpsLat: 8.4904,
          gpsLng: 8.5201,
          createdAt: baseTime.toISOString(),
        },
      ];

      const input: EvaluationBatchInput = {
        batchId: 'MN-NAS-2026-000101',
        mineralType: 'Tantalite Ore',
        estimatedWeightKg: 350.0,
        gpsLat: 8.4904,
        gpsLng: 8.5201,
        minerLicenseExpiryDate: '2029-12-31',
        createdAt: laterTime.toISOString(),
      };

      const result = flagEngine.evaluateBatch(input, existingBatches);

      expect(result.flagRulesTriggered).not.toContain('DUPLICATE_GPS_TIMESTAMP');
    });
  });

  // ---------------------------------------------------------------------------
  // CLEAN NON-FLAGGED SUCCESS CASE
  // ---------------------------------------------------------------------------
  it('should return isFlagged = false for a compliant batch payload', () => {
    const input: EvaluationBatchInput = {
      mineralType: 'Tantalite Ore',
      estimatedWeightKg: 400.0,
      gpsLat: 8.4904,
      gpsLng: 8.5201,
      minerLicenseExpiryDate: '2030-12-31',
      createdAt: '2026-07-24T10:00:00Z',
    };

    const result = flagEngine.evaluateBatch(input, []);

    expect(result.isFlagged).toBe(false);
    expect(result.flagRulesTriggered).toHaveLength(0);
    expect(result.reasons).toHaveLength(0);
  });
});
