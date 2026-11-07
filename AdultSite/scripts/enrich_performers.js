#!/usr/bin/env node
/**
 * Performer Metadata Batch Enrichment Tool
 * Automatically looks up missing birthdates, measurements, countries, and aliases
 * using StashDB GraphQL API (with automatic Wikidata fallback).
 *
 * Usage:
 *   node scripts/enrich_performers.js
 *   node scripts/enrich_performers.js --force      (overwrite existing fields)
 *   node scripts/enrich_performers.js --dry-run    (preview changes without writing to DB)
 */

const { db } = require('../server/db');
const providers = require('../server/providers');

const args = process.argv.slice(2);
const isForce = args.includes('--force');
const isDryRun = args.includes('--dry-run');

async function main() {
  console.log('='.repeat(65));
  console.log('🌟 Performer Metadata Batch Enrichment');
  console.log(`   Mode: ${isDryRun ? 'DRY-RUN (Preview only)' : 'LIVE'}`);
  console.log(`   Force Overwrite: ${isForce ? 'YES' : 'NO (Fill missing only)'}`);
  console.log('='.repeat(65));

  const models = db.prepare('SELECT * FROM models ORDER BY name ASC').all();
  console.log(`Found ${models.length} performer profiles in database.\n`);

  let enrichedCount = 0;
  let skippedCount = 0;
  let notFoundCount = 0;

  for (let i = 0; i < models.length; i++) {
    const m = models[i];
    const prefix = `[${i + 1}/${models.length}] ${m.name}`;

    const hasBirthdate = m.birthdate && m.birthdate.trim().length > 0;
    const hasMeasurements = m.measurements && m.measurements.trim().length > 0;
    const hasCountry = m.country && m.country.trim().length > 0 && m.country !== 'International';

    if (!isForce && hasBirthdate && hasMeasurements && hasCountry) {
      console.log(`⏩ ${prefix}: Complete (Born: ${m.birthdate}, ${m.country}, ${m.measurements})`);
      skippedCount++;
      continue;
    }

    try {
      const match = await providers.performers.lookupPerformer(m.name);
      if (!match) {
        console.log(`❓ ${prefix}: No metadata found in providers`);
        notFoundCount++;
        continue;
      }

      if (match.gender && (match.gender.toLowerCase() === 'male' || match.gender.toLowerCase() === 'transgender_male')) {
        console.log(`⏩ ${prefix}: Skipped non-female performer (${match.gender})`);
        skippedCount++;
        continue;
      }

      const updates = {};
      const changes = [];

      if (!m.gender || m.gender !== 'female') {
        updates.gender = 'female';
      }

      if ((isForce || !hasBirthdate) && match.birthdate) {
        updates.birthdate = match.birthdate;
        changes.push(`Birthdate: ${match.birthdate}`);
      }
      if ((isForce || !m.deathdate) && match.deathdate) {
        updates.deathdate = match.deathdate;
        changes.push(`Deathdate: ${match.deathdate}`);
      }
      if ((isForce || !hasMeasurements) && match.measurements) {
        updates.measurements = match.measurements;
        changes.push(`Measurements: ${match.measurements}`);
      }
      if ((isForce || !hasCountry) && (match.countryName || match.country)) {
        updates.country = match.countryName || match.country;
        changes.push(`Country: ${updates.country}`);
      }
      if ((isForce || !m.aliases) && match.aliases && match.aliases.length > 0) {
        updates.aliases = match.aliases.join(', ');
        changes.push(`Aliases: ${updates.aliases}`);
      }

      if (Object.keys(updates).length > 0) {
        if (!isDryRun) {
          const setCols = Object.keys(updates).map(k => `${k} = ?`).join(', ');
          const values = [...Object.values(updates), m.id];
          db.prepare(`UPDATE models SET ${setCols} WHERE id = ?`).run(...values);
        }
        console.log(`✨ ${prefix} (${match.source.toUpperCase()}):`);
        changes.forEach(c => console.log(`   + ${c}`));
        enrichedCount++;
      } else {
        console.log(`⏩ ${prefix}: Provider had no new fields to add`);
        skippedCount++;
      }
    } catch (err) {
      console.error(`❌ ${prefix}: Error querying metadata: ${err.message}`);
    }

    // Gentle delay to respect rate limits
    await new Promise(r => setTimeout(r, 200));
  }

  console.log('\n' + '='.repeat(65));
  console.log(`Summary:`);
  console.log(`   Enriched:  ${enrichedCount}`);
  console.log(`   Skipped:   ${skippedCount}`);
  console.log(`   Not Found: ${notFoundCount}`);
  console.log(`   Total:     ${models.length}`);
  console.log('='.repeat(65));
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
