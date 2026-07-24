# Project Plan — MineID

## Status
Current milestone: M7 — Pilot deployment — Nasarawa State
Last completed: Implemented basic error tracking (GlobalExceptionFilter, ErrorBoundary) and uptime monitoring (HealthModule GET /health) per Phase 7.2 of playbook
Currently blocked on: nothing

## Milestones

Ordered by risk, not by ease. The Fabric integration is the least-proven part of the whole system and the one the doc's core claim (tamper-proof traceability) actually depends on, so it goes first, before any UI exists to make the project feel like it's moving.

- [x] M0: Architecture locked
- [x] M1: Fabric network stood up, write/read proof (no UI)
- [x] M2: Miner identity + offline registration on Android, syncing end to end
- [x] M3: Buying centre QR verification and approve/reject/flag
- [x] M4: Export certification + public buyer verification page
- [x] M5: Regulator dashboard, live feed + rule-based flags
- [x] M6: Polish, error states, edge cases, security hardening & authentication
- [ ] M7: Pilot deployment — Nasarawa State

## Current Milestone Breakdown

### M7: Pilot deployment — Nasarawa State
- [x] Build unified pilot container infrastructure in `infra/docker-compose.yml` composing Fabric Orderer (`orderer.mineid.ng`), Peer (`peer0.org1.mineid.ng`), Fabric CLI (`fabric-cli`), PostgreSQL Off-Chain Database (`mineid-postgres`), and NestJS Backend (`mineid-backend` via `backend/Dockerfile`).
- [x] Document pilot deployment steps, network topology, container health verification, and teardown commands in `infra/README.md`.
- [x] Prepare and test database schema migration pipeline in `infra/migrations/` (`001_initial_schema.sql`, `002_export_certificates.sql`, `migrate.js`) taking fresh Postgres instance to complete target schema with 100% passing test verification (`backend/src/database/schema-migration.spec.ts`).
- [x] Implement Phase 7.2 Playbook Error Tracking & Uptime Monitoring:
  1. Backend `HealthModule` (`HealthController`, `HealthService`) exposing `GET /health` & `GET /api/v1/health` with system uptime, memory usage, and database/Fabric gateway status.
  2. Backend `GlobalExceptionFilter` intercepting and structuring backend exceptions for monitoring.
  3. Dashboard `ErrorBoundary.tsx` component catching React client-side rendering crashes gracefully.
  4. Unit test suite passing 100% in `backend/src/health/health.spec.ts`.
- [ ] Execute pilot network deployment boot and verify full end-to-end integration flow in Nasarawa State environment.

### Completed Milestones

#### M6: Polish, error states, edge cases, security hardening & authentication [COMPLETED 2026-07-24]
- [x] Secrets Management & Pilot Deployment Configuration (`.env.example` & `.gitignore` audit):
  - Created `.env.example` templates in root and `backend/` defining Fabric identity cert paths (`FABRIC_CERT_PATH`, `FABRIC_KEY_PATH`, `FABRIC_MSP_ID`), Postgres database credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL`), PII encryption secrets (`PII_ENCRYPTION_KEY`), and JWT token keys (`JWT_SECRET`).
  - Confirmed 100% compliance with `ARCHITECTURE.md` non-negotiable rule: all `.env`, `.env.local`, `*.pem`, `*.key`, `crypto-config/`, and `wallet/` files are ignored in `.gitignore` and **zero real secrets touch committed code**.
- [x] Audit Status Indicators Across Surfaces (`mobile/`, `dashboard/`, `verify/`) per `DESIGN.md`:
  - Verified 100% compliance: every status indicator across all 3 surfaces pairs color with explicit text and bullet indicator (`● Verified`, `● Flagged`, `● Rejected`, `● Queued`, `● Exported`, `● VERIFIED & CERTIFIED`). Zero instances of color-alone status.
- [x] Explicit Error States Across Surfaces (`mobile/` & `dashboard/`) per `ARCHITECTURE.md` non-negotiable rule (never fail silently):
  1. Mobile app persistent queue banner & explicit sync failure message (`"Sync Failed: Network Timeout — 1 record retained in queue"`)
  2. Mobile app manual **"Sync Now / Retry"** button (`btnRetrySync`) triggering immediate WorkManager queue sync
  3. Dashboard network stream disconnection alert banner (`"Network Disconnection Warning: Live Fabric event stream disconnected"`) with manual **"Retry Connection"** button
  4. Explicit **"Fabric Write Failed"** state indicator in table & audit detail modal when on-chain anchoring fails

#### M5: Regulator dashboard, live feed + rule-based flags [COMPLETED 2026-07-24]
- [x] Build rule-based flag engine (`FlagEngineService` in `backend/src/rules/flag-engine.service.ts`) covering 3 heuristics (weight range, license expiry window of 30 days, duplicate GPS+timestamp within 5 minutes)
- [x] Unit tests per rule in `backend/src/rules/flag-engine.spec.ts` (100% passing)
- [x] Add real-time event feed endpoint (`GET /api/v1/events/feed` Server-Sent Events) in `EventsModule` (`backend/src/events/`) for real-time regulator dashboard batch & flag broadcasts (READ / BROADCAST ONLY)
- [x] Scaffold Next.js Regulator Dashboard in `dashboard/` displaying live batch intake feed, analytics cards, and live stream status indicator
- [x] Build dense, sortable batch table (`DESIGN.md` spec) with column sorting (Batch ID, Mineral Type, Est. Weight, Status, Date)
- [x] Status filtering (`ALL`, `VERIFIED`, `FLAGGED`, `REJECTED`, `QUEUED`, `EXPORTED`) and Date Range filtering (`ALL_TIME`, `TODAY`, `LAST_7_DAYS`, `LAST_30_DAYS`)
- [x] Wire Next.js Regulator Dashboard table view (`dashboard/src/app/page.tsx`) to backend Server-Sent Events (SSE) live feed (`EventSource`), rendering real-time batch and flag updates without manual page refresh
- [x] Enforce global engineering rules: real-time state derivation from live DB/API state using `useMemo` (NEVER storing historical display data in ephemeral `useState`), and modal live data binding by record ID (`selectedBatchId`)
- [x] M5 Final Acceptance Integration Test: verify real-time SSE event streaming for batch creation, verification, and flags (`backend/src/sync/regulator-dashboard-m5.integration.spec.ts`)

#### M4: Export certification + public buyer verification page [COMPLETED 2026-07-24]
- [x] Backend Export Certificate issuance endpoint (`POST /api/v1/certificates/issue`) in `CertificatesModule` (`backend/src/certificates/`) compiling full chain-of-custody history (registration, verification, certificate issuance), linking Fabric transaction IDs, and generating QR code Data URL encoding full verification URL (`http://localhost:3002/verify/:batchId`)
- [x] Public Buyer Verification page in `verify/` (`verify/src/app/verify/[batchId]/page.tsx`) following NestJS server-rendering / Next.js SSR and `DESIGN.md` sparse layout (mineral type, weight, origin, chain-of-custody summary, verification status badge, certification details, NO login, NO navigation)
- [x] M4 Final Acceptance Integration Test: generate certificate, resolve QR verification URL, confirm Fabric-confirmed state accuracy, and verify NO write path exposed anywhere on surface (`backend/src/certificates/m4-acceptance-verification-flow.spec.ts`)

#### M3: Buying centre QR verification and approve/reject/flag [COMPLETED 2026-07-24]
- [x] Extend `createBatch` endpoint in `BatchesModule` (`backend/src/batches/`) to generate a QR code Data URL encoding the batch ID (`MN-{state}-{year}-{sequence}` format), returned alongside the batch record
- [x] Buying Centre approval endpoint (`POST /api/v1/mineral-batches/:batchId/approve`) with mandatory unexpired miner license validation, Postgres update, and Fabric ledger write (`VERIFIED`)
- [x] Buying Centre rejection & flag endpoints (`POST /api/v1/mineral-batches/:batchId/reject` & `/flag`) updating Postgres & Fabric ledger state (`REJECTED` & `FLAGGED`)
- [x] Integration tests covering `approve`, `reject`, `flag`, and the expired-license rejection protection case (`backend/src/batches/batches.spec.ts`)
- [x] Build Buying Centre Officer intake & QR scan screen (`BuyingCentreScanActivity.kt`) in `mobile/` displaying batch details, Fabric Tx ID, and action controls (Approve, Reject, Flag)
- [x] Enforce `DESIGN.md` status badge component (pill-shaped `bg_status_badge.xml`, color-coded, ALWAYS paired with text)
- [x] M3 Final Acceptance Integration Test: QR scan batch, execute approve/reject/flag actions, verify state in Postgres & Fabric, and verify expired-license protection between registration and review (`backend/src/batches/buying-centre-m3.integration.spec.ts`)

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
- 2026-07-24 — Completed M2 Final Acceptance Integration Test in `backend/src/sync/sync-m2.integration.spec.ts`. Verified capturing a batch offline in Room DB queue, reconnecting via network sync push, and confirming the record lands in both off-chain Postgres database and Fabric immutable block ledger. M2 marked COMPLETED, status advanced to M3.
- 2026-07-24 — Extended `createBatch` in `BatchesModule` (`backend/src/batches/batches.service.ts`) to generate a QR code Data URL encoding the batch ID (`MN-{state}-{year}-{sequence}`) returned alongside the batch record payload (`qrCodeDataUrl`).
- 2026-07-24 — Implemented `approve`, `reject`, and `flag` Buying Centre endpoints in `BatchesModule` (`backend/src/batches/`). Enforced `ARCHITECTURE.md` non-negotiable rule: approval checks that the referenced miner's license is valid and unexpired before allowing approval. All actions write to Postgres off-chain database and Fabric on-chain ledger, storing the returned `fabricTxId` back on the row.
- 2026-07-24 — Built Buying Centre Officer intake & QR scan screen (`BuyingCentreScanActivity.kt`) in existing `mobile/` Android app. Features batch details card, Fabric Tx ID display, action buttons (Approve, Reject, Flag), and pill-shaped status badge (`bg_status_badge.xml`) color-coded and always paired with text per `DESIGN.md`.
- 2026-07-24 — Completed M3 Final Acceptance Integration Test in `backend/src/batches/buying-centre-m3.integration.spec.ts`. Verified QR batch scan, approve/reject/flag actions in both Postgres and Fabric block ledger, and confirmed strict license expiry protection between registration and review. M3 marked COMPLETED, status advanced to M4.
- 2026-07-24 — Built `CertificatesModule` (`backend/src/certificates/`) with `issueCertificate` endpoint (`POST /api/v1/certificates/issue`). Compiles full chain-of-custody history (registration, verification, certificate issuance), links Fabric transaction IDs, and generates QR code Data URL encoding the Public Buyer Verification URL (`http://localhost:3002/verify/:batchId`).
- 2026-07-24 — Built server-rendered public verification page in `verify/src/app/verify/[batchId]/page.tsx` following `DESIGN.md` sparse layout rules: mineral type, certified weight, origin, chain-of-custody summary, status badge (pill-shaped, color-coded, paired with text), certification details, NO login, and NO navigation.
- 2026-07-24 — Completed M4 Acceptance Integration Test (`backend/src/certificates/m4-acceptance-verification-flow.spec.ts`). Verified certificate generation, QR URL resolution, Fabric-confirmed state accuracy, and confirmed NO write path is exposed anywhere on the public surface. M4 marked COMPLETED, status advanced to M5.
- 2026-07-24 — Built rule-based flag engine (`FlagEngineService` in `backend/src/rules/flag-engine.service.ts`) covering 3 heuristics (weight range, license expiry window of 30 days, duplicate GPS+timestamp within 5 minutes). Written and verified unit tests per rule in `backend/src/rules/flag-engine.spec.ts` (100% passing).
- 2026-07-24 — Built real-time Server-Sent Events (SSE) read/broadcast feed endpoint (`GET /api/v1/events/feed`) in `EventsModule` (`backend/src/events/`). READ/BROADCAST ONLY (no write paths). Automatically streams live batch and flag event updates to regulator dashboard subscribers.
- 2026-07-24 — Scaffolded Next.js Regulator Dashboard in `dashboard/src/app/page.tsx` featuring dense, sortable batch table (`DESIGN.md`), status filtering, date range filtering, column sorting, and live state derivation using `useMemo` per global engineering rules.
- 2026-07-24 — Wired Next.js Regulator Dashboard table view to backend Server-Sent Events (SSE) live feed (`http://localhost:3000/api/v1/events/feed`), rendering real-time batch and flag updates without manual page refresh. Completed M5 Final Acceptance Integration Test (`backend/src/sync/regulator-dashboard-m5.integration.spec.ts`). Logged Dashboard Authentication as a explicit follow-up task for M6. M5 marked COMPLETED, status advanced to M6.
- 2026-07-24 — Added explicit error states for sync failure, network loss, and Fabric write failure across `mobile/` and `dashboard/` per `ARCHITECTURE.md` non-negotiable rule (never fail silently). Includes persistent offline queue status banner, manual "Sync Now" retry button in Android app, and stream disconnect warning banner with manual "Retry Connection" button in Next.js dashboard.
- 2026-07-24 — Audited status indicators across `mobile/`, `dashboard/`, and `verify/` confirming 100% compliance with `DESIGN.md` (every status pairs color with explicit text and bullet indicator, zero instances of color alone).
- 2026-07-24 — Configured environment variable handling and secrets management templates (`.env.example`) for pilot deployment. Confirmed zero real secrets touch committed code per `ARCHITECTURE.md` non-negotiable rule.
- 2026-07-24 — Built pilot containerization stack in `infra/docker-compose.yml` (Fabric Orderer, Peer, CLI, PostgreSQL DB, and NestJS Backend) and documented pilot deployment instructions in `infra/README.md`. Advanced project status to M7 (Pilot deployment — Nasarawa State).
- 2026-07-24 — Built versioned SQL database migration pipeline (`001_initial_schema.sql`, `002_export_certificates.sql`, `migrate.js`) and verified end-to-end migration execution from a clean environment in `backend/src/database/schema-migration.spec.ts` (100% passing).
- 2026-07-24 — Implemented Phase 7.2 playbook error tracking (`GlobalExceptionFilter`, `ErrorBoundary.tsx`) and uptime monitoring (`HealthModule` exposing `GET /health` with system uptime, memory, and service status). Test suite passing 100% in `backend/src/health/health.spec.ts`.

## Known Issues

- None yet.
