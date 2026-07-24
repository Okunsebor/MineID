-- ==============================================================================
-- MineID Schema Definition (PostgreSQL 15+)
-- Table Naming Convention: snake_case, plural (per ARCHITECTURE.md)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 1. Miner Identities Table
-- ==============================================================================
-- NDPR DATA-HANDLING REVIEW FLAGS (per instructions.md):
-- [FLAGGED PII]: full_name_encrypted - Miner legal full name
-- [FLAGGED PII]: license_number_encrypted - Cadastre/Artisanal Mining License ID
-- [FLAGGED PII]: national_id_encrypted - National Identity Number (NIN)
-- [FLAGGED PII]: phone_encrypted - Personal phone contact number
-- Baseline Control: All PII fields MUST be encrypted at rest using AES-256-GCM
-- before insertion into PostgreSQL, including local dev environments.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS miner_identities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    miner_code VARCHAR(32) UNIQUE NOT NULL, -- e.g. MNR-NAS-00001
    
    -- Encrypted PII Fields (NDPR Flagged)
    full_name_encrypted TEXT NOT NULL,
    license_number_encrypted TEXT NOT NULL,
    national_id_encrypted TEXT NOT NULL,
    phone_encrypted TEXT,
    
    -- Unencrypted Administrative Metadata
    license_expiry_date DATE NOT NULL,
    state_code VARCHAR(10) NOT NULL DEFAULT 'NAS',
    registration_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 2. Buying Centres Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS buying_centres (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    centre_code VARCHAR(32) UNIQUE NOT NULL, -- e.g. BC-NAS-01
    name VARCHAR(255) NOT NULL,
    location_lga VARCHAR(100) NOT NULL,
    state_code VARCHAR(10) NOT NULL DEFAULT 'NAS',
    gps_lat NUMERIC(10, 7),
    gps_lng NUMERIC(10, 7),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 3. Mineral Batches Table
-- ==============================================================================
-- NDPR DATA-HANDLING REVIEW FLAGS (per instructions.md):
-- [FLAGGED PII]: gps_lat & gps_lng - Precise site coordinates when linked to miner_id
-- ==============================================================================
CREATE TABLE IF NOT EXISTS mineral_batches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_id VARCHAR(64) UNIQUE NOT NULL, -- e.g. MN-NAS-2026-000482
    miner_id UUID NOT NULL REFERENCES miner_identities(id),
    
    -- Mineral Metadata
    mineral_type VARCHAR(100) NOT NULL, -- e.g. Tantalite, Lithium, Lead, Zinc, Gold
    estimated_weight_kg NUMERIC(12, 3) NOT NULL,
    verified_weight_kg NUMERIC(12, 3),
    
    -- Geolocation & Photos
    gps_lat NUMERIC(10, 7) NOT NULL,
    gps_lng NUMERIC(10, 7) NOT NULL,
    site_photo_urls TEXT[],
    
    -- Fabric Ledger Reference & Status
    fabric_tx_id VARCHAR(128), -- Column anchoring Fabric on-chain proof (txId)
    status VARCHAR(32) NOT NULL DEFAULT 'QUEUED', -- QUEUED, VERIFIED, FLAGGED, REJECTED, EXPORTED
    flag_reason TEXT,
    buying_centre_id UUID REFERENCES buying_centres(id),
    
    -- Timestamps
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 4. Verification & Audit Events Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS verification_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_id UUID NOT NULL REFERENCES mineral_batches(id),
    action VARCHAR(50) NOT NULL, -- APPROVE, REJECT, FLAG, ISSUE_CERTIFICATE
    actor_id VARCHAR(128) NOT NULL,
    actor_role VARCHAR(50) NOT NULL,
    fabric_tx_id VARCHAR(128),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for Fast Query Performance
CREATE INDEX IF NOT EXISTS idx_miner_identities_miner_code ON miner_identities(miner_code);
CREATE INDEX IF NOT EXISTS idx_batches_batch_id ON mineral_batches(batch_id);
CREATE INDEX IF NOT EXISTS idx_batches_status ON mineral_batches(status);
CREATE INDEX IF NOT EXISTS idx_batches_miner_id ON mineral_batches(miner_id);
CREATE INDEX IF NOT EXISTS idx_events_batch_id ON verification_events(batch_id);
