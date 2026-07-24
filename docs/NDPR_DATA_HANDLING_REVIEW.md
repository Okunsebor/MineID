# NDPR Data-Handling Review Flag Register — MineID

**Compliance Requirement**: In accordance with `instructions.md` and Nigeria's Data Protection Regulation (NDPR), any field in the database schema that touches personal data — name, license ID, NIN, phone, GPS coordinates linked to an individual — **MUST** be flagged for a formal data-handling review before shipping to production.

---

## Flagged PII Field Register

| Table Name | Column Name | PII Description | Data Classification | Security Control Baseline | Data-Handling Review Status |
|---|---|---|---|---|---|
| `miner_identities` | `full_name_encrypted` | Miner's full legal name | **High Sensitivity PII** | AES-256-GCM Encrypted at Rest | **FLAGGED FOR REVIEW** |
| `miner_identities` | `license_number_encrypted` | Artisanal Mining License ID / Cadastre Reference | **High Sensitivity PII / Regulatory** | AES-256-GCM Encrypted at Rest | **FLAGGED FOR REVIEW** |
| `miner_identities` | `national_id_encrypted` | National Identification Number (NIN) | **Critical PII** | AES-256-GCM Encrypted at Rest | **FLAGGED FOR REVIEW** |
| `miner_identities` | `phone_encrypted` | Personal mobile phone contact | **Medium Sensitivity PII** | AES-256-GCM Encrypted at Rest | **FLAGGED FOR REVIEW** |
| `mineral_batches` | `gps_lat` & `gps_lng` | Site extraction coordinates linked to `miner_id` | **Geospatial PII** | Restricted API scope; unencrypted on working row for spatial querying | **FLAGGED FOR REVIEW** |

---

## Pre-Shipment Data Protection Controls

1. **At-Rest Encryption**: Plaintext storage of `full_name`, `license_number`, `national_id`, or `phone` is strictly prohibited in all environments, including local dev DBs.
2. **Access Control**: Role-based access control (RBAC) enforced on all endpoints querying `miner_identities`.
3. **Audit Log**: Every decryption request or access to miner PII records is logged to `verification_events`.
