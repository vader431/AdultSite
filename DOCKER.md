# 🐳 AdultSite Local Media Gallery — Docker Deployment Guide

This guide covers building, deploying, and managing **AdultSite Local Media Gallery & Studio Streaming Server** with Docker and Docker Compose.

---

## ⚡ Quick Start

### 1. Launch with Docker Compose (Recommended)

```bash
# Build image and start container in detached mode
docker compose up -d --build

# View real-time container logs
docker compose logs -f

# Stop the container
docker compose down
```

Open your browser at **[http://localhost:3000](http://localhost:3000)**.

---

## 🔒 Volume & Data Architecture

The container mounts host directories to ensure persistence while safeguarding original media files:

| Host Path | Container Path | Mode | Purpose |
|---|---|---|---|
| `./media` | `/app/media` | **`ro` (Read-Only)** | Original media library. **100% protected** against accidental alteration, overwrite, or deletion. |
| `./data` | `/app/data` | `rw` (Read-Write) | SQLite database (`library.sqlite`, WAL logs, and app state). |
| `./cache` | `/app/cache` | `rw` (Read-Write) | Generated WebP thumbnails and video preview snapshots. |
| `./config.json` | `/app/config.json` | `rw` (Read-Write) | Application configuration and custom source paths. |

> [!IMPORTANT]
> The media directory is mounted with `:ro` (read-only) by default. The container engine enforces read-only access at the kernel/filesystem level, guaranteeing that your media archive cannot be modified or deleted by web requests.

---

## ⚙️ Configuration & Environment Variables

Copy `.env.example` to `.env` to customize runtime settings:

```ini
# Host port exposed to your local network / machine
HOST_PORT=3000

# Container internal bindings
PORT=3000
HOST=0.0.0.0
NODE_ENV=production
```

### 📂 Using an External Drive or NAS for Media
If your media collection is located on a secondary drive or network share (e.g., `D:/AdultMedia` on Windows or `/mnt/nas/media` on Linux):

Update `docker-compose.yml`:
```yaml
volumes:
  - "D:/AdultMedia:/app/media:ro"
  - ./data:/app/data
  - ./cache:/app/cache
  - ./config.json:/app/config.json
```

---

## 🌐 Home Network (LAN) Streaming

Because the container binds to `0.0.0.0:3000`, the gallery is immediately accessible from other devices on your home Wi-Fi or LAN (tablets, iPad, smartphones, laptops, smart TVs).

1. Find your host computer's local IP address:
   - **Windows:** Run `ipconfig` in PowerShell (look for IPv4 Address, e.g., `192.168.1.50`).
   - **Linux / macOS:** Run `ip a` or `ifconfig`.
2. On your phone, tablet, or TV browser, open:
   ```text
   http://192.168.1.50:3000
   ```
   *(Replace with your actual host IP)*

---

## 💻 Live Development Mode (Hot-Reload)

To develop with live file editing and automatic reload without rebuilding images:

```bash
# Start dev container
docker compose -f docker-compose.dev.yml up -d

# View dev logs
docker compose -f docker-compose.dev.yml logs -f

# Stop dev container
docker compose -f docker-compose.dev.yml down
```

---

## 🧰 Management & Maintenance

### Rescan Catalog Inside Running Container
To trigger a media library re-scan while the container is running:
```bash
# Via cURL / HTTP
curl -X POST http://localhost:3000/api/scan

# Or inside the container shell
docker exec -it adultsite-gallery node -e "require('./server/scanner').scanLocalMediaDirectory()"
```

### Database Backup
Your database is persisted directly on the host in the `./data/` folder:
- To back up: Copy `./data/library.sqlite` to your backup location.
- To reset: Stop the container (`docker compose down`), delete or rename `./data/library.sqlite`, and start up again.
