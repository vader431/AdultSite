---
name: studio-licensing-manager
description: >-
  Generate, verify, and troubleshoot offline cryptographic licenses and activation gates for StudioSites.
  Use when working with serial keys, Crockford Base32 encoding, StudioLicensing keygen console,
  vault codes, or license verification endpoints.
---

# Studio Licensing Manager Skill

This skill provides procedures for offline cryptographic license key generation, algorithmic verification, and activation gate integration.

## Keygen Architecture

The system pairs with the standalone keygen console located at `C:\Users\User\Desktop\StudioLicensing` (port 3099).

### 1. The Crockford Base32 Alphabet Invariant
Serial keys encode 5-bit integer chunks using Crockford's 32-character alphabet:
```javascript
const BASE32_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
```
> [!CRITICAL]
> Never omit `'0'` or start the alphabet with `'1'` (which yields 31 characters). Any 5-bit chunk with value 31 evaluated against a 31-character alphabet produces `undefined`, resulting in corrupted serial keys (e.g., `ITC-VIP-QZZK-2und-efin-ed9N`).

### 2. License Key Structure
Keys follow the standardized format:
```text
[VAULT]-[TIER]-[PAYLOAD]-[CHECKSUM]
```
- **`VAULT`**: `ITC`, `DD`, `MET`, `TW`, `GMP`, `GW`, `CV`, `WLT`, `PH`, or `ALL` (universal master).
- **`TIER`**: `VIP`, `PRO`, `STANDARD`.
- **`PAYLOAD`**: Base32 encoded timestamp and random entropy.
- **`CHECKSUM`**: 4-character Crockford Base32 checksum computed via SHA-256 HMAC of secret seed, payload, and recipient.

### 3. Verification & Activation Endpoints
Every studio server implements:
- `GET /api/license/status` — Returns `{ activated: true, tier: 'VIP', vaultCode: '...', studioName: '...' }`.
- `POST /api/license/activate` — Validates key payload and stores activated state.
- `POST /api/license/deactivate` — Clears activation credentials.

Run ecosystem-wide status verification with:
```bash
node scripts/test_license_status.js
```
