# MineID Infrastructure & Local Fabric Test Network

This directory contains the infrastructure configuration for the **MineID** platform, including the single-org Hyperledger Fabric dev-mode network and the PostgreSQL off-chain database.

---

## Network Architecture & Ports

| Service | Container Name | Host Port(s) | Description |
|---|---|---|---|
| **Fabric Peer Node** | `peer0.org1.mineid.ng` | `7051` (API / gRPC)<br>`7052` (Chaincode Dev) | Single-org peer running in dev mode (`--peer-chaincodedev=true`) |
| **Fabric Orderer** | `orderer.mineid.ng` | `7050` (gRPC) | Single-org dev mode orderer service |
| **Fabric CLI** | `fabric-cli` | N/A | CLI container for administrative channel operations |
| **PostgreSQL DB** | `mineid-postgres` | `5432` | Working off-chain store for batch metadata & PII |

---

## Startup Commands

### 1. Boot the Fabric Test Network (Dev Mode)

From the project root directory, run:

```bash
docker-compose -f infra/docker-compose-fabric.yml up -d
```

Or in PowerShell:
```powershell
docker-compose -f infra/docker-compose-fabric.yml up -d
```

### 2. Boot PostgreSQL Database (Off-Chain Store)

```bash
docker-compose -f infra/docker-compose.yml up -d
```

### 3. Boot Both Infrastructure Services Together

```bash
docker-compose -f infra/docker-compose.yml -f infra/docker-compose-fabric.yml up -d
```

---

## Verifying Network Reachability

### Check Running Containers
```bash
docker ps --filter "name=mineid"
```

Expected output includes:
- `peer0.org1.mineid.ng` (Up, ports `7051`, `7052`)
- `orderer.mineid.ng` (Up, port `7050`)
- `fabric-cli` (Up)
- `mineid-postgres` (Up, port `5432`)

### Test Fabric Peer Port Connectivity
In PowerShell:
```powershell
Test-NetConnection -ComputerName localhost -Port 7051
Test-NetConnection -ComputerName localhost -Port 7052
```

In Bash:
```bash
nc -zv localhost 7051
nc -zv localhost 7052
```

---

## Fabric Gateway Connection Profile

The backend API (`backend/`) connects to this network using the connection profile located at:
`infra/connection-org1.json`

---

## Teardown Commands

To stop and remove containers:

```bash
docker-compose -f infra/docker-compose-fabric.yml -f infra/docker-compose.yml down -v
```
