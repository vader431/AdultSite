---
name: local-media-manager
description: >-
  Manage, index, process, and generate thumbnails and metadata for local photo sets
  and video collections in the local media gallery website. Use when adding new media sets,
  scanning directories, extracting video thumbnails with ffmpeg, generating image previews,
  or updating SQLite catalog records.
---

# Local Media Manager Skill

This skill provides step-by-step procedures for scanning, indexing, and preparing high-resolution photo sets and video releases for the local media gallery web application.

## Directory Structure Standards

Organize all raw local media under a structured layout:

```text
media/
├── models/
│   └── <model_slug>/
│       ├── profile.json            # Model bio, social tags, avatar
│       └── avatar.jpg
└── sets/
    └── <set_id>_<model_slug>_<title_slug>/
        ├── meta.json               # Set title, date, photographer, tags
        ├── photos/                 # High-resolution original images
        │   ├── 001.jpg
        │   └── ...
        ├── video/                  # High-definition video files
        │   └── main_4k.mp4
        └── previews/               # Generated thumbnails & web previews
            ├── thumb_cover.webp
            ├── filmstrip/
            └── storyboard.vtt
```

---

## 1. Media Ingestion & Directory Scanning

When scanning a new folder or receiving new media sets:

1. **Verify File Integrity:**
   - Ensure image files are valid JPEGs/PNGs/WebPs without corruption.
   - Verify video container format (MP4, MKV, WebM) and audio/video codecs (H.264/H.265/AV1).
2. **Extract EXIF & Video Metadata:**
   - Extract image dimensions, shooting timestamp, and color profiles.
   - Use `ffprobe` to extract video duration, bitrate, resolution, and frame rate:
     ```bash
     ffprobe -v quiet -print_format json -show_format -show_streams input_video.mp4
     ```
3. **Generate Unique Identifiers:**
   - Assign a deterministic `set_id` (e.g., hash or sequential ID) and sanitize folder/file names to URL-safe slugs.

---

## 2. Thumbnail & Preview Generation

Never serve full-resolution 4K/8K images in grid views. Generate lightweight WebP previews:

### A. Photo Set Grid Thumbnails
Generate 400px and 800px WebP thumbnails:
```bash
# Example sharp / ffmpeg command for batch thumbnail generation
ffmpeg -i original.jpg -vf "scale=600:-1:flags=lanczos" -q:v 80 thumb.webp
```

### B. Video Scrubbing Storyboards & Previews
Generate video timeline sprite sheets (or VTT timeline thumbnails) for hover scrubbing:
```bash
# Capture 1 frame every 5 seconds for storyboard previews
ffmpeg -i video.mp4 -vf "fps=1/5,scale=160:-1" -vsync vfr preview_%03d.jpg
```

---

## 3. Database Cataloging (SQLite)

Update or insert records into the local SQLite database:

- **`models` table:** ID, slug, display name, bio, avatar path.
- **`sets` table:** ID, model_id, title, release_date, type (`photo` | `video` | `hybrid`), file_count, rating.
- **`media_items` table:** ID, set_id, media_type, file_path, thumb_path, width, height, duration, size_bytes.
- **`tags` / `set_tags` tables:** Normalized tags (e.g., model name, shoot location, visual style).

---

## 4. Verification & Health Check

After indexing or processing media:

1. **Verify File Paths:** Confirm all database paths point to existing files on disk.
2. **Check Thumbnail Existence:** Ensure every set has a valid `cover_thumb.webp`.
3. **Verify Streamability:** Test that video files support fast start / HTTP range headers:
   ```bash
   # Ensure moov atom is at the beginning for fast web streaming
   ffmpeg -i input.mp4 -c copy -movflags +faststart output.mp4
   ```

---

## 5. Multi-Studio Ecosystem Orchestration & Verification

When operating or updating features across the 9 studio vaults:

1. **Ecosystem Audit:**
   Run the comprehensive syntax and parity check across all 9 studios:
   ```bash
   node scripts/audit_all.js
   ```

2. **Starting & Stopping Services:**
   - Launch all 9 portals simultaneously in background daemon mode:
     ```bash
     node scripts/start_all.js
     ```
   - Gracefully terminate all active studio processes on ports 3000-3010:
     ```bash
     node scripts/stop_all.js
     ```

3. **Verifying Health & Endpoints:**
   - License activation check:
     ```bash
     node scripts/test_license_status.js
     ```
   - Permalinks API check:
     ```bash
     node scripts/test_permalinks_status.js
     ```

4. **Multi-Source Dynamic Media Library Management:**
   Use the Storage Telemetry API (`GET /api/system/storage`) and Mounted Paths API (`/api/config/paths`) to dynamically mount external drives without restarting services.
