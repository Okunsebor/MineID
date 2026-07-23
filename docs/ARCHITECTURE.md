# ARCHITECTURE.md — MineID

Digital mineral traceability system for Nigeria's solid minerals sector. Pilot scope: Nasarawa State, in partnership with MineTech UniPod and Nasarawa State University Keffi.

## Stack and Why

| Layer | Choice | Why |
|---|---|---|
| Ledger | Hyperledger Fabric (permissioned) | Miners, buying centres, regulators, and buyers are known, permissioned parties, not anonymous ones. Fabric's channel and endorsement model matches that shape directly, rather than forcing a public-chain fit onto a private-consortium problem. |
| Mobile | Native Android, Kotlin | Field devices are low-end, often used in direct sunlight with gloves, and frequently offline. Native gives the closest control over camera, GPS, and local storage battery cost, which a cross-platform layer would add overhead to. |
| Backend | Node.js + NestJS | Structured module system keeps domain boundaries (identity, batches, sync, Fabric gateway) enforceable rather than implied. Fabric SDK support in Node is mature. |
| Off-chain store | PostgreSQL | Batch metadata, photos' storage references, user accounts, and buying centre records don't belong on-chain. Postgres holds the working data; Fabric holds the tamper-evident proof. |
| Public verification | Server-rendered page (NestJS view) | A buyer scans a QR code and should land on a page immediately, no app install, no build step to break. |
| Regulator dashboard | React (Next.js), separate from the verification page | The dashboard needs live filtering and state that a server-rendered page handles poorly. This wasn't part of the original stack lock — flagging it here as the working assumption. Revisit if it's wrong. |
| AI monitoring (v1) | Rule-based flags, not ML | The pilot hasn't produced enough transaction history to train anything real. Flags on weight-out-of-range, expired license, and duplicate GPS+timestamp deliver the same regulator value without pretending a model exists yet. |

## Folder Structure

```
/
├── mobile/          Native Android (Kotlin) — miner registration + buying centre scan app
├── backend/         NestJS API — auth, batch lifecycle, offline sync, Fabric gateway
├── chaincode/        Hyperledger Fabric smart contracts — batch state transitions
├── dashboard/        React/Next.js — regulator monitoring dashboard
├── verify/           Server-rendered public verification lookup
├── infra/            Fabric network config, docker-compose, deployment scripts
└── docs/             ARCHITECTURE.md, PLAN.md, instructions.md, DESIGN.md
```

Each top-level folder is its own concern. Nothing in `mobile/` talks to Fabric directly — only `backend/` holds chain credentials. This is a non-negotiable below, not just a style preference.

## Naming Conventions

- **Database tables**: `snake_case`, plural — `mineral_batches`, `buying_centres`, `miner_identities`, `verification_events`
- **API routes**: `/api/v1/kebab-case-plural` — `/api/v1/mineral-batches`, `/api/v1/buying-centres/:id/approve`
- **NestJS modules**: one per domain — `BatchesModule`, `IdentityModule`, `FabricGatewayModule`, `SyncModule`
- **Chaincode functions**: verb-first, PascalCase — `RegisterBatch`, `ApproveTransaction`, `FlagBatch`, `IssueCertificate`
- **Batch ID format**: `MN-{state-code}-{year}-{sequential}` — e.g. `MN-NAS-2026-000482`. Readable at a glance by a buying centre officer, not just a UUID nobody can sanity-check.
- **Kotlin**: standard Android conventions — PascalCase classes, camelCase functions and properties

## Data Flow

A batch's life, start to finish:

1. Miner captures batch data on Android — mineral type, estimated weight, GPS, site photos, license ID — while offline. This is written to a local Room/SQLite queue, not sent anywhere yet.
2. On reconnect, the app pushes queued records to `backend`'s sync endpoint. The backend validates the payload and writes batch metadata to Postgres; photos go to object storage, referenced by URL.
3. The backend calls the Fabric gateway, which invokes chaincode to write an immutable record — batch ID, hash of the metadata, miner identity reference, timestamp. Fabric returns a transaction ID, which gets stored back against the Postgres row.
4. At the buying centre, an officer scans the batch's QR code. The backend looks up Postgres, cross-checks against the Fabric ledger, and returns ownership, weight, and license status. The officer approves, rejects, or flags — each action writes the same way: Postgres first, then chaincode.
5. The regulator dashboard subscribes to backend events for a live feed. It does not write to Fabric directly.
6. At export, the backend generates a certificate linked to the batch's full chain history. A buyer scanning the export QR hits the public verification page, which reads the Fabric-confirmed state — read-only, no write path exposed publicly.

## Non-Negotiables

- **Mobile never writes to Fabric directly.** All chain writes go through the backend gateway. One point of control, one place holding chain credentials — not one per device in the field.
- **Miner PII is encrypted at rest.** License numbers and identity documents fall under Nigeria's Data Protection Regulation. Plaintext storage of this data is not acceptable at any stage, including local dev.
- **A buying centre approval requires a valid, unexpired license check.** No approval path skips this, including manual overrides.
- **AI/rule-based flags never auto-reject.** Every flag routes to human regulator review. Automatic rejection risks locking out legitimate artisanal miners over a false positive, which works against the pilot's own inclusion goal.
- **A failed offline sync never fails silently.** The miner sees it, and the record stays queued until it resolves — it does not just vanish.
- **No secrets in client code or in the repo.** Fabric identity certs, database credentials, API keys — environment variables or a secrets manager, never committed, never hardcoded on the Android side.
