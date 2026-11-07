#!/usr/bin/env node

/**
 * CLI Media Indexer & Thumbnail Generator
 * Usage: node .agents/skills/local-media-manager/scripts/scan_and_index.js
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const db = require('../../../../server/db');

const ROOT_DIR = path.resolve(__dirname, '../../../../');
const MEDIA_DIR = path.join(ROOT_DIR, 'media');
const CACHE_DIR = path.join(ROOT_DIR, 'cache', 'thumbs');

if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

console.log('🔍 Starting local media scanner...');
console.log(`📂 Media Directory: ${MEDIA_DIR}`);

if (!fs.existsSync(MEDIA_DIR)) {
  console.log('⚠️ Media directory does not exist yet. Creating media/ ...');
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
}

const entries = fs.readdirSync(MEDIA_DIR, { withFileTypes: true });
let indexedCount = 0;

for (const entry of entries) {
  if (entry.isDirectory()) {
    const setDir = path.join(MEDIA_DIR, entry.name);
    console.log(`📁 Scanning set folder: ${entry.name}`);

    // Check for images
    const files = fs.readdirSync(setDir);
    const imageFiles = files.filter(f => /\.(jpe?g|png|webp)$/i.test(f));
    const videoFiles = files.filter(f => /\.(mp4|mkv|webm|mov)$/i.test(f));

    console.log(`   Found ${imageFiles.length} photos, ${videoFiles.length} videos.`);
    indexedCount++;
  }
}

console.log(`✅ Scan complete. Processed ${indexedCount} folders.`);
