# Full REST API v1 Suite & API Key Authentication System

Implementation plan for extending the vault server with a structured, authenticated REST API v1, API key management UI, and interactive documentation explorer.

## User Review & Critical Decisions

> [!IMPORTANT]
> The user confirmed the following architectural choices in Phase 1:

- **Confirmed Core API Additions**: Production-grade REST API v1 endpoints covering media sets, performer profiles, multi-parameter search, system statistics, and vault health telemetry.
- **Confirmed Authentication & Security**: API Key validation via `X-API-Key` request header or `Authorization: Bearer <key>` header middleware, with key generation, revocation, and scope management stored in SQLite.
- **Confirmed Response Formatting**: Standardized JSON response envelope featuring page-based pagination (`page`, `limit`, `total`, `totalPages`), flexible sorting (`sortBy`, `order`), multi-attribute filtering, and selective sparse fields (`fields=id,title,cover_image`).

---

## 1. Overview & Core Concept

- **What It Does**: Exposes a secure, developer-friendly RESTful API interface (`/api/v1/*`) to programmatically query local media sets, search performer biometrics and location catalogs, inspect vault health telemetry, and manage key access tokens.
- **Target Audience / Persona**: Vault administrators, external client applications, home automation scripts, and custom media center integrations needing structured JSON access.
- **Key Value**: Provides standardized, machine-readable API access with robust security, rate limits, selective field projections, and an in-app interactive API Explorer UI.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **API Key Generation & Administration**:
   - User opens **Settings Modal** -> navigates to **Developer API** tab (`#tabApiBtn`).
   - Views active API keys with key masks (`itc_live_8f...a92b`), created dates, last used timestamps, and permissions.
   - Clicks **"+ Create New API Key"**, enters a descriptive key name (e.g., "HomeAssistant Sync Script"), selects scopes (`read:sets`, `read:performers`, `write:metadata`), and receives a freshly generated secret key (`itc_sec_...`) with a one-click copy button.
   - Ability to revoke or delete compromised keys instantly.

2. **Interactive API Explorer & Documentation**:
   - Direct link in settings tab: **"Open Interactive API Explorer"**.
   - Renders an endpoint browser inside the application featuring endpoint badges (`GET`, `POST`), required scopes, query parameter builders, test execution, and live JSON response preview with syntax highlighting.

### Visual Identity & Theme

- **Aesthetic Direction**: Technical, sleek developer portal interface integrated with Nexora Dark & Cyber theme tokens.
- **Color Tokens**:
  - `GET` method pill: Emerald green badge (`rgba(16, 185, 129, 0.18)` / `#34d399`).
  - `POST` method pill: Cyan blue badge (`rgba(56, 189, 248, 0.18)` / `#38bdf8`).
  - Key secret copy box: Dark code container (`rgba(0,0,0,0.5)` with accent cyan borders).
- **Interactive Feedback**: Flash copy confirmation toasts, instant key revocation modals, live test request execution with response latency timers.

---

## 3. Key Product Decisions & Trade-Offs

### Decision 1: API Middleware & Versioning Strategy
- **Chosen Approach**: Prefix all developer API endpoints with `/api/v1/` and apply `authenticateApiKey` express middleware. Internal browser UI endpoints (`/api/stats`, `/api/models`) remain accessible for the web client, while `/api/v1/*` enforces key validation or session fallback.
- **Why**: Prevents breaking changes to existing internal client endpoints while providing a clean, versioned interface for external integrations.

### Decision 2: API Key Storage & Hashing in SQLite
- **Chosen Approach**: Store API keys in a dedicated `api_keys` table in SQLite (`db.js`). Store cryptographically hashed key secrets (SHA-256 with salt) so raw keys cannot be exposed if database snapshots are backed up.
- **Why**: Security best practice preventing plaintext key leaks while enabling fast indexed lookup.

### Decision 3: Standardized JSON Response Envelope
- **Chosen Approach**: Wrap all `/api/v1/*` endpoints in a predictable response envelope:
  ```json
  {
    "success": true,
    "meta": {
      "page": 1,
      "limit": 24,
      "total": 1632,
      "totalPages": 68
    },
    "data": [ ... ]
  }
  ```
- **Why**: Enables consistent client parsing, simple pagination controls, and robust error handling across all endpoints.

---

## 4. Technical Architecture & Data Strategy

### Architecture & System Layout

```
 ┌───────────────────────────────────────────────────────────────────┐
 │                     Client Application / API Consumer             │
 └─────────────────────────────────┬─────────────────────────────────┘
                                   │
                                   │  HTTP /api/v1/* (X-API-Key Header)
                                   ▼
 ┌───────────────────────────────────────────────────────────────────┐
 │                   Express Server (/server/app.js)                │
 │  ┌─────────────────────────────────────────────────────────────┐  │
 │  │      API Key Authentication Middleware (server/auth.js)     │  │
 │  └──────────────────────────────┬──────────────────────────────┘  │
 │                                 │ Valid Key & Scope               │
 │                                 ▼                                 │
 │  ┌─────────────────────────────────────────────────────────────┐  │
 │  │              REST API v1 Controller Routes                  │  │
 │  │   • GET  /api/v1/sets           (Paginated & Filtered Sets)  │  │
 │  │   • GET  /api/v1/sets/:id       (Single Set Detail)          │  │
 │  │   • GET  /api/v1/performers     (Paginated Performers)       │  │
 │  │   • GET  /api/v1/performers/:slug (Single Performer Detail)   │  │
 │  │   • GET  /api/v1/search         (Unified Multi-Type Search)  │  │
 │  │   • GET  /api/v1/vault/health   (Vault Telemetry & Gaps)     │  │
 │  │   • POST /api/v1/keys           (Create API Key - Admin UI)  │  │
 │  │   • DELETE /api/v1/keys/:id     (Revoke Key - Admin UI)      │  │
 │  └──────────────────────────────┬──────────────────────────────┘  │
 └─────────────────────────────────┼─────────────────────────────────┘
                                   │
                                   ▼
 ┌───────────────────────────────────────────────────────────────────┐
 │                     SQLite Database (server/db.js)                │
 │  Tables: sets, models, api_keys, system_config                    │
 └───────────────────────────────────────────────────────────────────┘
```

### Database Schema Addition (`server/db.js`)

```sql
CREATE TABLE IF NOT EXISTS api_keys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  scopes TEXT DEFAULT 'read:sets,read:performers',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME,
  is_active INTEGER DEFAULT 1
);
```

### Endpoint Specification Map

| Method | Endpoint | Scopes Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/sets` | `read:sets` | Returns paginated sets with `page`, `limit`, `sortBy`, `type`, `lesbian`, `year`, and `fields`. |
| `GET` | `/api/v1/sets/:id` | `read:sets` | Returns full detail for a set by ID or set number. |
| `GET` | `/api/v1/performers` | `read:performers` | Returns paginated performer roster filtered by `country`, `ethnicity`, `search`. |
| `GET` | `/api/v1/performers/:slug` | `read:performers` | Returns full performer profile, stats, and archived set history. |
| `GET` | `/api/v1/search` | `read:sets` | Performs unified search across set titles, performer names, tags, and filming locations. |
| `GET` | `/api/v1/vault/health` | `read:vault` | Returns catalog coverage percentage, storage telemetry, and gap breakdowns. |
| `GET` | `/api/v1/keys` | Session / Admin | Returns list of active API keys for Key Management UI. |
| `POST` | `/api/v1/keys` | Session / Admin | Generates a new API key and returns raw token once. |
| `DELETE` | `/api/v1/keys/:id` | Session / Admin | Revokes/deletes an existing API key. |

---

## 5. Implementation Plan Steps

1. **Step 1: Database & Auth Middleware Layer** (`server/db.js`, `server/auth.js`)
   - Create `api_keys` table migration in SQLite.
   - Implement `generateApiKey()`, `verifyApiKey(token)`, and `revokeApiKey(id)` helpers.
   - Write `authenticateApiKey` express middleware supporting `X-API-Key` and `Authorization: Bearer` headers.

2. **Step 2: REST API v1 Route Controller** (`server/routes/api_v1.js` or `server/app.js`)
   - Implement `/api/v1/sets`, `/api/v1/sets/:id`, `/api/v1/performers`, `/api/v1/performers/:slug`, `/api/v1/search`, `/api/v1/vault/health`.
   - Implement sparse field projection (`fields=id,title,cover_image`), pagination math, and sorting parameters.

3. **Step 3: Developer API Settings Panel** (`client/index.html`, `client/js/app.js`, `client/css/styles.css`)
   - Add **Developer API** tab (`#tabApiBtn`) in Settings Modal.
   - Build active keys table with prefix masks, created date, last used date, and scope pills.
   - Build **"Create API Key"** modal with scope selection checkboxes and copyable secret dialog.

4. **Step 4: Interactive API Explorer Modal** (`client/js/api_explorer.js`)
   - Build interactive API Explorer UI with endpoint lists, parameter input forms, live header builder, and syntax-highlighted JSON response preview.

5. **Step 5: Compilation & Verification**
   - Run `compile_applet` and `lint_applet` co-executed.
   - Test API key generation, endpoint response formatting, invalid token rejection (401 Unauthorized), and field projection via `curl`.
