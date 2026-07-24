-- ==============================================================================
-- Migration 001: Initial MineID Schema
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Miner Identities Table
CREATE TABLE IF NOT EXISTS miner_identities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    miner_code VARCHAR(32) UNIQUE NOT NULL,
    full_name_encrypted TEXT NOT NULL,
    license_number_encrypted TEXT NOT NULL,
    national_id_encrypted TEXT NOT NULL,
    phone_encrypted TEXT,
    license_expiry_date DATE NOT NULL,
    state_code VARCHAR(10) NOT NULL DEFAULT 'NAS',
    registration_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Buying Centres Table
CREATE TABLE IF NOT EXISTS buying_centres (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    centre_code VARCHAR(32) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    location_lga VARCHAR(100) NOT NULL,
    state_code VARCHAR(10) NOT NULL DEFAULT 'NAS',
    gps_lat NUMERIC(10, 7),
    gps_lng NUMERIC(10, 7),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Mineral Batches Table
CREATE TABLE IF NOT EXISTS mineral_batches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_id VARCHAR(64) UNIQUE NOT NULL,
    miner_id UUID NOT NULL REFERENCES miner_identities(id),
    mineral_type VARCHAR(100) NOT NULL,
    estimated_weight_kg NUMERIC(12, 3) NOT NULL,
    verified_weight_kg NUMERIC(12, 3),
    gps_lat NUMERIC(10, 7) NOT NULL,
    gps_lng NUMERIC(10, 7) NOT NULL,
    site_photo_urls TEXT[],
    fabric_tx_id VARCHAR(128),
    status VARCHAR(32) NOT NULL DEFAULT 'QUEUED',
    flag_reason TEXT,
    buying_centre_id UUID REFERENCES buying_centres(id),
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Verification Events Table
CREATE TABLE IF NOT EXISTS verification_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_id UUID NOT NULL REFERENCES mineral_batches(id),
    action VARCHAR(50) NOT NULL,
    actor_id VARCHAR(128) NOT NULL,
    actor_role VARCHAR(50) NOT NULL,
    fabric_tx_id VARCHAR(128),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_miner_identities_miner_code ON miner_identities(miner_code);
CREATE INDEX IF NOT EXISTS idx_batches_batch_id ON mineral_batches(batch_id);
CREATE INDEX IF NOT EXISTS idx_batches_status ON mineral_batches(status);
CREATE INDEX IF NOT EXISTS idx_batches_miner_id ON mineral_batches(miner_id);
CREATE INDEX IF NOT EXISTS idx_events_batch_id ON verification_events(batch_id);
