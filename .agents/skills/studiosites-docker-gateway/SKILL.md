---
name: studiosites-docker-gateway
description: >-
  Manage Docker multi-container stack, independent service lifecycles, and Nginx reverse proxy.
  Use when starting/stopping studio containers independently, debugging *.localhost subdomains,
  editing docker-compose.yml, or inspecting dynamic Nginx resolver configurations.
---

# StudioSites Docker Gateway Skill

This skill details Docker Compose container management and Nginx reverse proxy configuration for the StudioSites ecosystem.

## Domain & Container Mappings

| Studio | Container Name | Local Port | Reverse Proxy Domain |
| :--- | :--- | :--- | :--- |
| Gateway | `studiosites-gateway` | `80` | `localhost`, `hub.localhost` |
| InTheCrack | `studiosites-itc` | `3000` | `itc.localhost` |
| DigitalDesire | `studiosites-dd` | `3001` | `dd.localhost` |
| MetArt | `studiosites-metart` | `3002` | `metart.localhost` |
| Twistys | `studiosites-twistys` | `3003` | `twistys.localhost` |
| GiveMePink | `studiosites-givemepink` | `3004` | `givemepink.localhost` |
| Girlsway | `studiosites-girlsway` | `3005` | `girlsway.localhost` |
| CinemaVault | `studiosites-cinemavault` | `3006` | `cinemavault.localhost` |
| WeLiveTogether | `studiosites-welivetogether` | `3007` | `welivetogether.localhost` |
| Penthouse | `studiosites-penthouse` | `3010` | `penthouse.localhost` |

---

## Independent Container Lifecycle

Containers are designed to start and stop completely independently:
```bash
# Stop a single studio container
docker compose stop twistys

# Restart only MetArt
docker compose up -d metart

# Start all containers in background
.\docker_start.bat
# or: docker compose up -d

# Stop entire stack
.\docker_stop.bat
# or: docker compose down
```

### Dynamic DNS Resolution Invariant
Nginx configurations in `docker/nginx/conf.d/studios.conf` MUST use Docker's internal DNS resolver and variable proxy passes:
```nginx
resolver 127.0.0.11 valid=10s ipv6=off;
set $upstream_itc http://studiosites-itc:3000;
proxy_pass $upstream_itc;
```
Using static hostnames (e.g. `proxy_pass http://studiosites-itc:3000;` directly) causes Nginx to crash at boot if any studio container is down. With dynamic variables, Nginx resolves hostnames on-demand and renders `docker/nginx/html/offline.html` if the upstream is stopped.
