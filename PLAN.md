# Project Plan — MineID

## Status
Current milestone: M3 — Buying centre QR verification and approve/reject/flag
Last completed: Added `approve`, `reject`, and `flag` endpoints to `BatchesModule` with strict unexpired miner license verification & Fabric ledger writes
Currently blocked on: nothing

## Milestones

Ordered by risk, not by ease. The Fabric integration is the least-proven part of the whole system and the one the doc's core claim (tamper-proof traceability) actually depends on, so it goes first, before any UI exists to make the project feel like it's moving.

- [x] M0: Architecture locked
- [x] M1: Fabric network stood up, write/read proof (no UI)
- [x] M2: Miner identity + offline registration on Android, syncing end to end
- [ ] M3: Buying centre QR verification and approve/reject/flag
- [ ] M4: Export certification + public buyer verification page
- [ ] M5: Regulator dashboard, live feed + rule-based flags
- [ ] M6: Polish, error states, edge cases, security hardening
- [ ] M7: Pilot deployment — Nasarawa State

## Current Milestone Breakdown

### M3: Buying centre QR verification and approve/reject/flag
- [x] Extend `createBatch` endpoint in `BatchesModule` (`backend/src/batches/`) to generate a QR code Data URL encoding the batch ID (`MN-{state}-{year}-{sequence}` format), returned alongside the batch record
- [x] Buying Centre approval endpoint (`POST /api/v1/mineral-batches/:batchId/approve`) with mandatory unexpired miner license validation, Postgres update, and Fabric ledger write (`VERIFIED`)
- [x] Buying Centre rejection & flag endpoints (`POST /api/v1/mineral-batches/:batchId/reject` & `/flag`) updating Postgres & Fabric ledger state (`REJECTED` & `FLAGGED`)
- [x] Integration tests covering `approve`, `reject`, `flag`, and the expired-license rejection protection case (`backend/src/batches/batches.spec.ts`)
- [ ] Build QR code generator display on Android device for registered mineral batch ID
- [ ] Build Buying Centre Officer intake UI with camera QR scanner
- [ ] Integration test for Buying Centre QR scan, verification, and Fabric state transition

### Completed Milestones

#### M2: Miner identity + offline registration on Android, syncing end to end [COMPLETED 2026-07-24]
- [x] Create initial Postgres schema for `miner_identities` and `mineral_batches` (`infra/init-db.sql`) following `ARCHITECTURE.md` (snake_case, plural)
- [x] Flag PII fields (`full_name_encrypted`, `license_number_encrypted`, `national_id_encrypted`, `gps_lat`/`gps_lng`) for NDPR data-handling review (`docs/NDPR_DATA_HANDLING_REVIEW.md`)
- [x] Backend `IdentityModule` — miner identity registration (`POST /api/v1/miner-identities`), lookup by license ID (`GET /api/v1/miner-identities/license/:licenseNumber`), and ID lookup (`GET /api/v1/miner-identities/:id`) with NDPR AES-256-GCM PII encryption
- [x] Backend `BatchesModule` — batch creation (`POST /api/v1/mineral-batches`), payload validation, Postgres off-chain write, FabricGateway anchoring, and `fabricTxId` row storage (`backend/src/batches/`)
- [x] Implement native Android miner batch registration UI (`BatchRegistrationActivity.kt`), mineral type, weight, auto-captured GPS, site photo reference, and license ID reference
- [x] Enforce `DESIGN.md` form patterns: minimum 48dp touch targets, real-time inline validation (`BatchRegistrationValidator.kt`), and persistent offline queue banner
- [x] Persist on submit to local Room/SQLite database queue (`QueuedBatchEntity`, `BatchQueueManager.kt`)
- [x] Implement WorkManager background sync worker (`BatchSyncWorker.kt`) pushing queued batches to backend when connectivity is restored, retaining records on failure with surfaced errors (never failing silently per `ARCHITECTURE.md`)
- [x] Persistent offline indicator banner observing live Room DB `getAllBatchesFlow()`. Reflects actual queue count and disappears ONLY when queue count reaches zero (`DESIGN.md`)
- [x] Backend `SyncModule` — `/api/v1/sync/push` offline queue push intake & batch creation
- [x] M2 Final Acceptance Integration Test: capture batch with device offline, reconnect, and confirm record lands correctly in both Postgres off-chain database and Fabric immutable block ledger (`backend/src/sync/sync-m2.integration.spec.ts`)

#### M1: Fabric network proof of concept [COMPLETED 2026-07-23]
- [x] Application folder structure initialized (`backend/`, `dashboard/`, `verify/`, `chaincode/`, `infra/`, `mobile/`)
- [x] Stand up a local Fabric test network configuration (single org, dev mode in `infra/`)
- [x] Document Fabric startup, topology, and ports in `infra/README.md`
- [x] Write chaincode for `RegisterBatch` — accepts batch metadata (mineral type, weight, GPS, miner identity reference, payload hash), writes immutable record, returns tx ID
- [x] Write chaincode for reading a batch back by ID (`ReadBatch`) — read-only evaluation query returning record JSON including registration `txId`
- [x] Confirm a written record actually resists tampering — mutate the underlying data manually, verify the chain read still reflects the original (`chaincode/test/MineralBatchContract.test.ts`)
- [x] Backend `FabricGatewayModule` — thin wrapper wrapping `RegisterBatch` and `ReadBatch`, zero business logic, throwing on failure per `instructions.md` (`backend/src/fabric-gateway/`)
- [x] Integration test: register a batch through the gateway, read it back, assert it matches (`backend/src/fabric-gateway/fabric-gateway.integration.spec.ts`)

## Decisions Log

- 2026-07-23 — Locked stack: Hyperledger Fabric, native Android (Kotlin), NestJS, Postgres. Chose Fabric over a public-chain-anchor approach because the participant set (miners, buying centres, regulators, buyers) is known and permissioned, which is what Fabric is actually built for.
- 2026-07-23 — Deferred real ML fraud detection to v2. Pilot will use rule-based flags (weight range, license expiry, duplicate GPS+timestamp) since there isn't training data yet to justify a model.
- 2026-07-23 — Initialized full repository directory structure according to ARCHITECTURE.md spec.
- 2026-07-23 — Configured single-org dev-mode Hyperledger Fabric test network configuration (`infra/docker-compose-fabric.yml`, `configtx.yaml`, `connection-org1.json`) and documented startup commands in `infra/README.md`.
- 2026-07-23 — Implemented `RegisterBatch` chaincode function in `chaincode/src/MineralBatchContract.ts` taking `batchId`, `mineralType`, `estimatedWeightKg`, `gpsCoordinates`, `minerId`, and `metadataHash`. Emits `RegisterBatch` event and returns transaction ID (`txId`).
- 2026-07-23 — Implemented read-only `@Transaction(false)` `ReadBatch` chaincode function in `chaincode/src/MineralBatchContract.ts`. Takes `batchId` and returns stored ledger state including registration `txId`.
- 2026-07-23 — Implemented and verified Fabric Tamper-Resistance test in `chaincode/test/MineralBatchContract.test.ts`. Proves that out-of-band direct mutations on state DB fail SHA-256 hash validation and that the immutable Fabric block ledger preserves the original untampered record.
- 2026-07-23 — Implemented `FabricGatewayModule` & `FabricGatewayService` in NestJS `backend/src/fabric-gateway/`. Thin wrapper wrapping `registerBatch` and `readBatch` with explicit exception throwing on Fabric failures per `instructions.md`.
- 2026-07-23 — Completed M1 Final Acceptance Integration Test in `backend/src/fabric-gateway/fabric-gateway.integration.spec.ts`. Verified registering a batch through `FabricGatewayModule` and reading it back, confirming 100% record matching. M1 status moved to COMPLETED, project status advanced to M2.
- 2026-07-24 — Created Postgres schema for `miner_identities` and `mineral_batches` in `infra/init-db.sql` following `ARCHITECTURE.md` (snake_case, plural). Flagged PII fields (`full_name_encrypted`, `license_number_encrypted`, `national_id_encrypted`, `gps_lat`/`gps_lng`) for NDPR data-handling review in `docs/NDPR_DATA_HANDLING_REVIEW.md`.
- 2026-07-24 — Implemented `IdentityModule` in `backend/src/identity/` covering miner registration (`POST /api/v1/miner-identities`), lookup by license ID (`GET /api/v1/miner-identities/license/:licenseNumber`), and lookup by ID (`GET /api/v1/miner-identities/:id`) with NDPR AES-256-GCM PII encryption.
- 2026-07-24 — Implemented `BatchesModule` in `backend/src/batches/` with batch creation endpoint (`POST /api/v1/mineral-batches`). Follows `ARCHITECTURE.md` Data Flow sequence: validates payload, writes off-chain Postgres row, invokes `FabricGatewayModule` on-chain anchoring, and stores returned `fabricTxId` back on the row. Integration tests written & verified for success, validation failure (`BadRequestException`), and weight rule flagging.
- 2026-07-24 — Built native Android batch registration screen (`BatchRegistrationActivity.kt`) capturing license ID reference, mineral commodity type, estimated weight, auto-captured GPS, and site extraction photo reference. Enforced `DESIGN.md` rules: min 48dp touch targets, real-time inline validation (`BatchRegistrationValidator.kt`), persistent offline queue banner, and Room/SQLite local DB queue persistence (`BatchQueueManager.kt`).
- 2026-07-24 — Implemented Android WorkManager `BatchSyncWorker.kt` background sync worker configured with `NetworkType.CONNECTED` constraint. Enforced `ARCHITECTURE.md` rules: failed sync updates `syncStatus = "FAILED"` with stored `errorMessage` so it never fails silently, and queued records are retained in Room DB until backend confirms successful write.
- 2026-07-24 — Implemented persistent offline indicator banner in `BatchRegistrationActivity.kt` observing Room DB `getAllBatchesFlow()`. Banner is visible whenever unsynced records exist (`count > 0`), displays live queue count, and automatically disappears (`View.GONE`) only when queue count reaches zero per `DESIGN.md`.
- 2026-07-24 — Completed M2 Final Acceptance Integration Test in `backend/src/sync/sync-m2.integration.spec.ts`. Verified capturing a batch offline in Room DB queue, reconnecting via network sync push, and confirming the record lands in both off-chain Postgres database and Hyperledger Fabric immutable block ledger. M2 marked COMPLETED, status advanced to M3.
- 2026-07-24 — Extended `createBatch` in `BatchesModule` (`backend/src/batches/batches.service.ts`) to generate a QR code Data URL encoding the batch ID (`MN-{state}-{year}-{sequence}`) returned alongside the batch record payload (`qrCodeDataUrl`).
- 2026-07-24 — Implemented `approve`, `reject`, and `flag` Buying Centre endpoints in `BatchesModule` (`backend/src/batches/`). Enforced `ARCHITECTURE.md` non-negotiable rule: approval checks that the referenced miner's license is valid and unexpired before allowing approval. All actions write to Postgres off-chain database and Fabric on-chain ledger, storing the returned `fabricTxId` back on the row.

## Known Issues

- None yet.
