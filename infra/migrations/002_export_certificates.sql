-- ==============================================================================
-- Migration 002: Export Certificates & Verification Records
-- ==============================================================================

CREATE TABLE IF NOT EXISTS export_certificates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    certificate_number VARCHAR(64) UNIQUE NOT NULL, -- e.g. CERT-NG-NAS-000482
    batch_id VARCHAR(64) NOT NULL REFERENCES mineral_batches(batch_id),
    mineral_type VARCHAR(100) NOT NULL,
    verified_weight_kg NUMERIC(12, 3) NOT NULL,
    origin_state VARCHAR(100) NOT NULL DEFAULT 'Nasarawa State, Nigeria',
    verification_url TEXT NOT NULL,
    qr_code_data_url TEXT NOT NULL,
    fabric_tx_id VARCHAR(128) NOT NULL,
    issued_by VARCHAR(128) NOT NULL,
    issued_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_export_certs_cert_no ON export_certificates(certificate_number);
CREATE INDEX IF NOT EXISTS idx_export_certs_batch_id ON export_certificates(batch_id);
