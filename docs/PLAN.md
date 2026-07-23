# Project Plan — MineID

## Status
Current milestone: M1 — Fabric network proof of concept
Last completed: Application Initialization & Infrastructure Setup
Currently blocked on: local Docker boot (awaiting user execution)

## Milestones

Ordered by risk, not by ease. The Fabric integration is the least-proven part of the whole system and the one the doc's core claim (tamper-proof traceability) actually depends on, so it goes first, before any UI exists to make the project feel like it's moving.

- [x] M0: Architecture locked
- [x] Application codebase initialized & configured across all 6 core sub-systems
- [ ] M1: Fabric network stood up, write/read proof (no UI)
- [ ] M2: Miner identity + offline registration on Android, syncing end to end
- [ ] M3: Buying centre QR verification and approve/reject/flag
- [ ] M4: Export certification + public buyer verification page
- [ ] M5: Regulator dashboard, live feed + rule-based flags
- [ ] M6: Polish, error states, edge cases, security hardening
- [ ] M7: Pilot deployment — Nasarawa State

## Current Milestone Breakdown

### M1: Fabric network proof of concept
- [x] Application folder structure initialized (`backend/`, `dashboard/`, `verify/`, `chaincode/`, `infra/`, `mobile/`)
- [x] Backend NestJS API established with AES-256-GCM NDPR PII encryption & domain modules
- [x] Regulator Dashboard built with Next.js & DESIGN.md color/type tokens
- [x] Public Buyer Verification Page setup (`verify/`)
- [x] Smart Contract chaincode (`MineralBatchContract.ts`) implemented
- [x] Infrastructure Docker Compose (`infra/docker-compose.yml`) & Database Schema (`infra/init-db.sql`) configured
- [x] Native Android Kotlin project structure & Room offline queue schema created
- [ ] Stand up local Fabric test network (`docker-compose -f infra/docker-compose.yml up -d`)
- [ ] Integration test: register a batch through the gateway, read it back, assert it matches

## Decisions Log

- 2026-07-23 — Locked stack: Hyperledger Fabric, native Android (Kotlin), NestJS, Postgres. Chose Fabric over a public-chain-anchor approach because the participant set (miners, buying centres, regulators, buyers) is known and permissioned, which is what Fabric is actually built for.
- 2026-07-23 — Deferred real ML fraud detection to v2. Pilot will use rule-based flags (weight range, license expiry, duplicate GPS+timestamp) since there isn't training data yet to justify a model.
- 2026-07-23 — Regulator dashboard assumed to be a separate React/Next.js app rather than server-rendered, since it needs live filtering. This wasn't part of the original stack lock conversation — worth confirming before M5 starts.
- 2026-07-23 — Initialized full repository directory structure according to ARCHITECTURE.md spec.
- 2026-07-23 — Configured AES-256-GCM encryption service in backend (`IdentityModule`) to enforce NDPR PII compliance for miner names, license numbers, and national IDs at rest.

## Known Issues

- None yet — codebase initialized and configured.
