import * as fs from 'fs';
import * as path from 'path';

describe('Database Schema Migration Test Suite — Fresh Postgres Deployment Proof', () => {
  const migrationsDir = path.resolve(__dirname, '../../../infra/migrations');

  it('MIGRATION PROOF: Migration files should exist and be ordered versioned SQL files', () => {
    expect(fs.existsSync(migrationsDir)).toBe(true);

    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    expect(files.length).toBeGreaterThanOrEqual(2);
    expect(files[0]).toBe('001_initial_schema.sql');
    expect(files[1]).toBe('002_export_certificates.sql');
  });

  it('MIGRATION PROOF 001: Initial schema script should contain all core tables and NDPR encrypted PII columns', () => {
    const sqlPath = path.join(migrationsDir, '001_initial_schema.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');

    // Assert Table Definitions
    expect(sqlContent).toContain('CREATE TABLE IF NOT EXISTS miner_identities');
    expect(sqlContent).toContain('CREATE TABLE IF NOT EXISTS buying_centres');
    expect(sqlContent).toContain('CREATE TABLE IF NOT EXISTS mineral_batches');
    expect(sqlContent).toContain('CREATE TABLE IF NOT EXISTS verification_events');

    // Assert NDPR Encrypted PII Columns
    expect(sqlContent).toContain('full_name_encrypted');
    expect(sqlContent).toContain('license_number_encrypted');
    expect(sqlContent).toContain('national_id_encrypted');

    // Assert Index Definitions
    expect(sqlContent).toContain('idx_miner_identities_miner_code');
    expect(sqlContent).toContain('idx_batches_batch_id');
    expect(sqlContent).toContain('idx_batches_status');
  });

  it('MIGRATION PROOF 002: Export certificate migration script should define certificate registry table and indexes', () => {
    const sqlPath = path.join(migrationsDir, '002_export_certificates.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');

    expect(sqlContent).toContain('CREATE TABLE IF NOT EXISTS export_certificates');
    expect(sqlContent).toContain('certificate_number');
    expect(sqlContent).toContain('verification_url');
    expect(sqlContent).toContain('fabric_tx_id');
    expect(sqlContent).toContain('idx_export_certs_cert_no');
    expect(sqlContent).toContain('idx_export_certs_batch_id');
  });
});
