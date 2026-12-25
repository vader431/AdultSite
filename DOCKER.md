# 🐳 StudioSites Multi-Studio Docker Architecture & Reverse Proxy Guide

The StudioSites ecosystem supports full containerization with an Nginx reverse proxy. Each of the 9 studio portals runs as an **independent microservice container**, allowing you to start, stop, scale, or inspect individual studios without affecting the others.

---

## 🏛️ Ecosystem Roster & URLs

When running via Docker Compose, access any studio portal directly via its official subdomain or direct mapped port:

| Studio Portal | Service Name | Subdomain (Port 80) | Direct Mapped Port |
| :--- | :--- | :--- | :---: |
| **InTheCrack** | `inthecrack` | [http://inthecrack.localhost](http://inthecrack.localhost) | `:3000` |
| **DigitalDesire** | `digitaldesire` | [http://digitaldesire.localhost](http://digitaldesire.localhost) | `:3001` |
| **MetArt & MetArtX** | `metart` | [http://metart.localhost](http://metart.localhost) | `:3002` |
| **TwistysArchive** | `twistys` | [http://twistys.localhost](http://twistys.localhost) | `:3003` |
| **GiveMePink** | `givemepink` | [http://givemepink.localhost](http://givemepink.localhost) | `:3004` |
| **Girlsway Vault** | `girlsway` | [http://girlsway.localhost](http://girlsway.localhost) | `:3005` |
| **CinemaVault** | `cinemavault` | [http://cinemavault.localhost](http://cinemavault.localhost) | `:3006` |
| **WeLiveTogether** | `welivetogether` | [http://welivetogether.localhost](http://welivetogether.localhost) | `:3007` |
| **Penthouse Gold** | `penthouse` | [http://penthouse.localhost](http://penthouse.localhost) | `:3010` |
| **Ecosystem Gateway** | `proxy` | [http://localhost](http://localhost) | `:80` / `:8080` |

> **Note on `.localhost` subdomains:** Modern browsers (Chrome, Edge, Firefox, Brave) resolve all `*.localhost` domains directly to `127.0.0.1` locally with zero configuration required.

---

## 🚀 Quick Start

### 1. Start the entire ecosystem (Nginx proxy + all 9 studios):
```bash
docker compose up -d
```

### 2. Check live status of all containers:
```bash
docker compose ps
```

### 3. Stop the entire ecosystem:
```bash
docker compose down
```

---

## ⚡ Independent Container Control

Each studio container has its own lifecycle. Stopping or starting one container **never impacts** the other studios or the Nginx reverse proxy.

### Start or Stop a Single Studio:
```bash
# Stop CinemaVault
docker compose stop cinemavault

# Start CinemaVault back up
docker compose start cinemavault

# Restart only InTheCrack
docker compose restart inthecrack

# Start only Girlsway and Nginx proxy
docker compose up -d proxy girlsway
```

### Dynamic Graceful Fallback:
If you visit a studio whose container is currently stopped (e.g. `http://cinemavault.localhost`), the Nginx reverse proxy dynamically catches the 502/503 status and serves a sleek dark-mode **Offline Studio Screen**, displaying the exact `docker compose start <service>` command needed to bring it online.

---

## 📁 Volume Persistence

All critical state is bound directly to your local workspace directories:
- **`data/`**: Persistent SQLite database catalogs.
- **`cache/`**: Generated WebP thumbnails, contact sheets, and live upcoming schedule caches.
- **`media/`**: Local physical photosets and video media files.
- **`config.json`**: Studio settings, countdown timing, and mounted path preferences.

---

## 🔐 Optional Environment Variables & Offline Shell

- **Archive Assistant (`GEMINI_API_KEY`):** All 9 containers ship with the **Offline Catalog** assistant engine working out of the box with zero keys. To enable the optional server-side **Gemini AI** mode, pass `GEMINI_API_KEY` via container environment variables (never hardcoded in client files or committed to Git).
- **Exact Runtime Cache:** Exact per-clip duration lookups hydrated via `POST /api/catalog/exact-durations` are cached alongside `cache/` metadata on disk so they persist across container restarts.
- **PWA Service Worker Boundary:** Each vault's `sw.js` caches only the lightweight app shell and explicitly excludes `/api/*`, `/stream/*`, and `/cache/*` routes so live API data and streaming media always come straight from the container.

---

## 📜 Viewing Logs

```bash
# Follow logs for a specific studio:
docker compose logs -f inthecrack

# Follow Nginx reverse proxy access logs:
docker compose logs -f proxy
```

