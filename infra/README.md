# MineID Infrastructure & Pilot Deployment Guide

This directory contains the complete containerized infrastructure configuration for the **MineID** solid mineral traceability platform, covering the Hyperledger Fabric permissioned ledger network, PostgreSQL database off-chain store, and the NestJS backend service API.

---

## 🏗️ Pilot Architecture Overview

```
                        ┌────────────────────────────────────────┐
                        │      Next.js Regulator Dashboard       │
                        │        Public Verification Surface     │
                        └───────────────────┬────────────────────┘
                                            │ HTTP / SSE Stream
                                            ▼
                        ┌────────────────────────────────────────┐
                        │        MineID NestJS Backend API       │
                        │       (container: mineid-backend)      │
                        └───────────┬────────────────┬───────────┘
                                    │                │
                        gRPC / Port 7051             │ SQL / Port 5432
                                    │                │
            ┌───────────────────────▼──┐          ───▼──────────────────────┐
            │  Hyperledger Fabric Peer │          │   PostgreSQL Database   │
            │  (peer0.org1.mineid.ng)  │          │   (mineid-postgres)     │
            └──────────────┬───────────┘          └─────────────────────────┘
                           │
            ┌──────────────▼───────────┐
            │ Fabric Orderer Consensus │
            │   (orderer.mineid.ng)    │
            └──────────────────────────┘
```

---

## 🔌 Container Network Topology & Exposed Ports

| Service Name | Container Name | Host Port | Network | Description |
|---|---|---|---|---|
| **PostgreSQL Database** | `mineid-postgres` | `5432` | `mineid-net` | Relational off-chain store for miner identities, batch records, and verification audit logs. |
| **Fabric Peer Node** | `peer0.org1.mineid.ng` | `7051` (API / gRPC)<br>`7052` (Chaincode Dev) | `mineid-net` | Single-org Fabric peer running chaincode smart contracts (`MineralBatchContract`). |
| **Fabric Orderer** | `orderer.mineid.ng` | `7050` (Consensus) | `mineid-net` | Ordering service node managing Fabric ledger transaction blocks. |
| **Fabric CLI** | `fabric-cli` | N/A | `mineid-net` | Administrative container for channel joining and chaincode management. |
| **NestJS Backend** | `mineid-backend` | `3000` | `mineid-net` | Node.js REST API & SSE real-time stream broadcast server. |

---

## 🚀 Step-by-Step Pilot Deployment Instructions

### Prerequisites
- **Docker Desktop / Docker Engine** (v24.0+)
- **Docker Compose** (v2.20+)
- **OpenSSL** (for key generation)

---

### Step 1: Environment Variables Setup

Copy the template `.env.example` file to create your local `.env` configuration:

```bash
cp .env.example .env
```

Generate a 256-bit (32-byte) hex key for NDPR PII encryption:

```bash
openssl rand -hex 32
```

Paste the generated key into your `.env` file for `PII_ENCRYPTION_KEY`.

---

### Step 2: Boot Complete Pilot Stack (Database, Fabric Network, and Backend API)

From the repository root directory, run:

```bash
docker-compose -f infra/docker-compose.yml up -d --build
```

Or from the `infra/` directory:

```bash
docker-compose up -d --build
```

---

### Step 3: Verify Container Health & Network Connectivity

Inspect running containers:

```bash
docker ps --filter "name=mineid"
```

Expected healthy output:
- `mineid-postgres` (Up / Healthy, port `5432`)
- `orderer.mineid.ng` (Up, port `7050`)
- `peer0.org1.mineid.ng` (Up, ports `7051`, `7052`)
- `fabric-cli` (Up)
- `mineid-backend` (Up, port `3000`)

Check backend health check endpoint:

```bash
curl http://localhost:3000/api/v1/events/status
```

Expected response: `{"status":"online","service":"EventsModule","timestamp":"..."}`

---

### Step 4: Ledger & Data Persistence Teardown

To shut down all containers cleanly while preserving database volumes:

```bash
docker-compose -f infra/docker-compose.yml down
```

To perform a complete clean teardown (removing all container state and PostgreSQL volumes):

```bash
docker-compose -f infra/docker-compose.yml down -v
```

---

## 🔒 Security & NDPR Secrets Management

Per the **`ARCHITECTURE.md` Non-Negotiable Rule**:
- Real private keys (`*.key`), TLS certificates (`*.crt`), `.env` files, and database passwords are **NEVER** committed to Git repositories.
- All secrets are injected dynamically at runtime via environment variables or docker secret mounts.
