#!/usr/bin/env bash
# ============================================================================
# Interactive & CLI Local Debian (.deb) Installer Builder for StudioSites
# Usage:
#   ./desktop/build_deb_local.sh
#   ./desktop/build_deb_local.sh --studio itc
#   ./desktop/build_deb_local.sh --all
#   ./desktop/build_deb_local.sh --studio hub --debug --install-deps
# ============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

export PATH="${CARGO_HOME:-$HOME/.cargo}/bin:$HOME/.cargo/bin:$PATH"

STUDIO=""
BUILD_ALL=false
DEBUG_BUILD=false
INSTALL_DEPS=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --studio|-s)
      STUDIO="${2:-}"
      shift 2
      ;;
    --all|-a)
      BUILD_ALL=true
      shift
      ;;
    --debug|-d)
      DEBUG_BUILD=true
      shift
      ;;
    --install-deps)
      INSTALL_DEPS=true
      shift
      ;;
    --help|-h)
      echo "Usage: $0 [--studio <id>] [--all] [--debug] [--install-deps]"
      exit 0
      ;;
    *)
      echo "[ERROR] Unknown argument: $1"
      exit 1
      ;;
  esac
done

echo "============================================================================"
echo "           STUDIOSITES LINUX DEBIAN (.deb) INSTALLER BUILDER                "
echo "============================================================================"

if [[ "$INSTALL_DEPS" == true ]] && command -v apt-get >/dev/null 2>&1; then
  echo "[INFO] Installing Ubuntu/Debian Tauri system dependencies..."
  sudo apt-get update
  sudo apt-get install -y --no-install-recommends \
    curl ca-certificates build-essential pkg-config libssl-dev \
    libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev \
    librsvg2-dev patchelf xdg-utils file
fi

# 1. Pre-flight toolchain checks
if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js is not installed or not in PATH."
  exit 1
fi
if ! command -v cargo >/dev/null 2>&1; then
  echo "[ERROR] Rust / Cargo is not installed or not in PATH."
  echo "        Install via: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh"
  exit 1
fi

NODE_VER="$(node -v)"
CARGO_VER="$(cargo --version)"
echo "[OK] Toolchain: Node $NODE_VER | $CARGO_VER"

if command -v pkg-config >/dev/null 2>&1; then
  if ! pkg-config --exists webkit2gtk-4.1 2>/dev/null; then
    echo "[WARN] webkit2gtk-4.1 dev headers not detected. Run with --install-deps if the build fails."
  fi
fi

# Ensure root & desktop-apps dependencies are installed
if [[ ! -d "$ROOT_DIR/node_modules" ]]; then
  echo "[INFO] Installing root Node dependencies..."
  npm ci --omit=dev
fi
if [[ ! -d "$ROOT_DIR/desktop-apps/node_modules" ]]; then
  echo "[INFO] Installing Tauri CLI dependencies in desktop-apps/..."
  (cd "$ROOT_DIR/desktop-apps" && npm ci)
fi

# 2. Interactive selection if no CLI flags provided
if [[ "$BUILD_ALL" == false && -z "$STUDIO" ]]; then
  echo ""
  echo "Select which Linux .deb App Installer(s) to build:"
  echo "  [0] ALL 10 Apps (Unified Hub + all 9 Studios)"
  echo "  [1] hub            - StudioSites Cinema Hub (Unified)"
  echo "  [2] itc            - InTheCrack Cinema"
  echo "  [3] dd             - DigitalDesire Cinema"
  echo "  [4] metart         - MetArt Atelier"
  echo "  [5] twistys        - Twistys Archive"
  echo "  [6] givemepink     - GiveMePink Vault"
  echo "  [7] girlsway       - Girlsway Cinema"
  echo "  [8] cinemavault    - CinemaVault Studio"
  echo "  [9] welivetogether - WeLiveTogether Loft"
  echo " [10] penthouse      - Penthouse Gold Archive"
  echo ""

  read -r -p "Enter choice (0-10 or studio ID, default=1): " choice
  choice="${choice:-1}"
  choice_lower="$(echo "$choice" | tr '[:upper:]' '[:lower:]' | xargs)"

  case "$choice_lower" in
    0|all) BUILD_ALL=true ;;
    1)  STUDIO="hub" ;;
    2)  STUDIO="itc" ;;
    3)  STUDIO="dd" ;;
    4)  STUDIO="metart" ;;
    5)  STUDIO="twistys" ;;
    6)  STUDIO="givemepink" ;;
    7)  STUDIO="girlsway" ;;
    8)  STUDIO="cinemavault" ;;
    9)  STUDIO="welivetogether" ;;
    10) STUDIO="penthouse" ;;
    *)  STUDIO="$choice_lower" ;;
  esac

  if [[ "$DEBUG_BUILD" == false ]]; then
    read -r -p "Build profile: [R] Release (optimized, default) or [D] Debug (faster)? " mode_choice
    if [[ "${mode_choice:-}" =~ ^[dD] ]]; then
      DEBUG_BUILD=true
    fi
  fi
fi

# 3. Build arguments & run scripts/build_desktop_apps.js
NODE_ARGS=("$ROOT_DIR/scripts/build_desktop_apps.js")
if [[ "$BUILD_ALL" == true ]]; then
  NODE_ARGS+=("--all")
else
  NODE_ARGS+=("--studio" "$STUDIO")
fi
if [[ "$DEBUG_BUILD" == true ]]; then
  NODE_ARGS+=("--debug")
fi

echo ""
echo "Starting local Linux .deb build..."
node "${NODE_ARGS[@]}"

if [[ "$BUILD_ALL" == true ]]; then
  OUT_FOLDER="$ROOT_DIR/dist/desktop"
else
  OUT_FOLDER="$ROOT_DIR/dist/desktop/$STUDIO"
fi

echo ""
echo "============================================================================"
echo " .deb PACKAGES READY: $OUT_FOLDER"
echo " Install with: sudo apt install \"$OUT_FOLDER\"/*.deb"
echo "============================================================================"
