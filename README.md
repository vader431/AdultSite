# 🏛️ Studio Sites Archive Ecosystem

Unified directory consolidating all 9 flagship studio vault portals into a single managed workspace with 1-click lifecycle scripts.

## 🎬 Studio Roster & Port Allocations

| Studio Portal | Directory | Port | Hostname / URL | Category |
| :--- | :--- | :---: | :--- | :--- |
| **InTheCrack** | `AdultSite/` | `:3000` | `inthecrack.localhost`<br>`http://localhost:3000` | Erotic Solos & Duos |
| **DigitalDesire** | `DigitalDesire/` | `:3001` | `digitaldesire.localhost`<br>`http://localhost:3001` | Haute Couture & Glamour |
| **MetArt & MetArtX** | `MetArtArchive/` | `:3002` | `metart.localhost`<br>`http://localhost:3002` | Fine-Art Atelier |
| **TwistysArchive** | `TwistysArchive/` | `:3003` | `twistys.localhost`<br>`http://localhost:3003` | Pop Glamour & TOTM |
| **GiveMePink** | `GiveMePink/` | `:3004` | `givemepink.localhost`<br>`http://localhost:3004` | Sensual Sapphic Romance |
| **Girlsway Vault** | `Girlsway/` | `:3005` | `girlsway.localhost`<br>`http://localhost:3005` | Narrative Sapphic Cinema |
| **CinemaVault** | `CinemaVault/` | `:3006` | `cinemavault.localhost`<br>`http://localhost:3006` | Feature Film Cinema |
| **WeLiveTogether** | `WeLiveTogether/` | `:3007` | `welivetogether.localhost`<br>`http://localhost:3007` | Loft Roommates Reality |
| **Penthouse Gold** | `PenthouseArchive/` | `:3010` | `penthouse.localhost`<br>`http://localhost:3010` | Golden-Age Magazine |

## 🚀 Lifecycle Scripts

- `start_all.bat`: Concurrently launches all 9 studio vault servers on their assigned ports (`3000`–`3010`).
- `stop_all.bat`: Cleanly terminates all running studio processes across ports `3000`–`3010`.
- `restart_all.bat`: Clean stop and re-launch of all studio portals.
- `scripts/status.js`: Checks live HTTP status and catalog counts across all 9 studio ports.
- `finalize_adultsite_move.bat`: Run once when `AdultSite` is not open as the root workspace in your IDE to replace the `Desktop\AdultSite` folder with a clean physical folder inside `StudioSites\AdultSite`.

