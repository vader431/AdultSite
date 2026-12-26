/**
 * Shared Core — Extended Archive Assistant Commands (All 9 Studio Vaults)
 *
 * Adds two deterministic slash-command families:
 *  1. Scenes & Clips: /scene, /clips, /findclip, /runtime, /play, /seek,
 *     /nextclip, /prevclip, /next, /prev, /nav
 *  2. Admin & Sync:   /sync, /cache, /prewarm, /posture, /audit, /dlq, /admin
 *
 * Mutating admin actions are NEVER executed server-side by the LLM — they emit
 * explicit client-dispatched `admin_api` actions that use the unlocked session
 * passcode header and prompt an inline Confirm/Cancel modal for destructive ops.
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');

function sanitizeText(val, max = 120) {
  return String(val == null ? '' : val).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function formatSeconds(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (!s) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function cleanClipTitle(rawTitle, sceneIdx, clipIdx) {
  let t = sanitizeText(rawTitle, 140);
  if (!t) return '';
  t = t
    .replace(new RegExp(`^scene\\s*${sceneIdx}\\s*(?:[-•:]?\\s*)?clip\\s*${clipIdx}\\s*[-•:]*\\s*`, 'i'), '')
    .replace(new RegExp(`^clip\\s*#?0*${clipIdx}\\s*[-•:]*\\s*`, 'i'), '')
    .trim();
  return t;
}

function resolveDetailsDir(vaultRoot) {
  const base = vaultRoot ? path.resolve(vaultRoot) : path.resolve(__dirname, '..', 'AdultSite');
  const envCache = process.env.CACHE_DIR && path.basename(base) === 'AdultSite'
    ? path.resolve(process.env.CACHE_DIR)
    : path.join(base, 'cache');
  const detailsDir = path.resolve(envCache, 'metadata', 'collection_details');
  if (!detailsDir.startsWith(envCache + path.sep)) return null;
  return detailsDir;
}

function readCollectionDetail(detailsDir, setNum) {
  if (!detailsDir || !Number.isInteger(setNum) || setNum <= 0) return null;
  const target = path.resolve(detailsDir, `${setNum}.json`);
  if (!target.startsWith(detailsDir + path.sep) || !fs.existsSync(target)) return null;
  try {
    return JSON.parse(fs.readFileSync(target, 'utf8'));
  } catch (_) {
    return null;
  }
}

function extractClipsWithLabels(detail, setNum) {
  const active = Array.isArray(detail?.clips) ? detail.clips.filter((c) => c && c.active !== false) : [];
  const sceneCounts = new Map();
  let cumulative = 0;
  return active.map((c, idx) => {
    const sceneNum = Number(c.scene || c.scene_number || 1) || 1;
    const nextIdx = (sceneCounts.get(sceneNum) || 0) + 1;
    sceneCounts.set(sceneNum, nextIdx);
    const title = cleanClipTitle(c.title || c.name || '', sceneNum, nextIdx);
    const dur = Math.max(0, Number(c.duration || c.length || c.seconds || 0) || 0);
    const startSec = cumulative;
    cumulative += dur;
    const label = title ? `Scene ${sceneNum} Clip ${nextIdx} ${title}` : `Scene ${sceneNum} Clip ${nextIdx}`;
    return {
      index: idx + 1,
      sceneNum,
      clipNum: nextIdx,
      title,
      label,
      durationSec: dur,
      durationFormatted: dur > 0 ? formatSeconds(dur) : '',
      timestamp: formatSeconds(startSec) || '0:00',
      synopsis: sanitizeText(c.description || c.synopsis || '', 220),
      thumbUrl: `/api/itc/clip-thumb/${setNum}/${idx + 1}`
    };
  });
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LOOKUP = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
};

function isTwistysVault(studio, vaultRoot) {
  const sid = String(studio?.id || studio?.key || '').toLowerCase();
  const sname = String(studio?.name || '').toLowerCase();
  const folder = vaultRoot ? path.basename(path.resolve(vaultRoot)).toLowerCase() : '';
  return sid === 'twistys' || sname.includes('twistys') || folder === 'twistysarchive';
}

function getExtendedCommandCatalog(labels = {}, studio = null, vaultRoot = '') {
  const relSingular = labels.releaseSingular || 'set';
  const base = [
    // Scenes & Clips
    {
      name: 'scene',
      aliases: ['scenes', 'chapters'],
      syntax: `/scene <${relSingular}# | title>`,
      example: '/scene 2096',
      category: 'Scenes & Clips',
      requiresArg: true,
      description: 'Summarize a release with full Scene/Clip breakdown and exact runtimes.'
    },
    {
      name: 'clips',
      aliases: ['cliplist'],
      syntax: `/clips <${relSingular}#>`,
      example: '/clips 2096',
      category: 'Scenes & Clips',
      requiresArg: true,
      description: 'List every clip/chapter in a release with timestamps, durations, and 16:9 thumbnails.'
    },
    {
      name: 'findclip',
      aliases: ['clipsearch'],
      syntax: '/findclip <keyword>',
      example: '/findclip pool',
      category: 'Scenes & Clips',
      requiresArg: true,
      description: 'Search clip titles and descriptions across cached collection metadata.'
    },
    {
      name: 'runtime',
      aliases: ['duration'],
      syntax: '/runtime <set# | min-max>',
      example: '/runtime 20-40',
      category: 'Scenes & Clips',
      requiresArg: true,
      description: 'Show exact per-clip runtime math for a set, or filter video sets by minute range.'
    },
    {
      name: 'play',
      aliases: ['chapter'],
      syntax: '/play <clip# | scene.clip | title>',
      example: '/play 2.1',
      category: 'Scenes & Clips',
      requiresArg: true,
      description: 'Jump the active video player directly to a specific clip or chapter.'
    },
    {
      name: 'seek',
      aliases: ['jump'],
      syntax: '/seek <mm:ss | hh:mm:ss>',
      example: '/seek 04:30',
      category: 'Scenes & Clips',
      requiresArg: true,
      description: 'Seek the active video player to a specific timestamp.'
    },
    {
      name: 'nextclip',
      aliases: [],
      syntax: '/nextclip',
      example: '/nextclip',
      category: 'Scenes & Clips',
      requiresArg: false,
      description: 'Skip to the next clip inside the active release.'
    },
    {
      name: 'prevclip',
      aliases: [],
      syntax: '/prevclip',
      example: '/prevclip',
      category: 'Scenes & Clips',
      requiresArg: false,
      description: 'Return to the previous clip inside the active release.'
    },
    {
      name: 'next',
      aliases: ['nextset'],
      syntax: '/next',
      example: '/next',
      category: 'Scenes & Clips',
      requiresArg: false,
      description: 'Open the next release using your active browse mode (Video, Photo Sets, or Performer).'
    },
    {
      name: 'prev',
      aliases: ['prevset'],
      syntax: '/prev',
      example: '/prev',
      category: 'Scenes & Clips',
      requiresArg: false,
      description: 'Open the previous release using your active browse mode.'
    },
    {
      name: 'navmode',
      aliases: ['browseorder'],
      syntax: '/navmode <auto|browse|performer>',
      example: '/navmode browse',
      category: 'Scenes & Clips',
      requiresArg: true,
      description: 'Switch Previous/Next navigation order between Active Page, Media Type, and Performer.'
    },

    // Admin & Sync
    {
      name: 'sync',
      aliases: [],
      syntax: '/sync <status|models|model <name>|bios|bio <name>|dates|covers|synopses|durations|sizes|catalog|all|test stashdb>',
      example: '/sync bios',
      category: 'Admin & Sync',
      requiresArg: false,
      description: 'Run model, bio, metadata, cover, synopsis, duration, or full catalog sync jobs (passcode-aware).'
    },
    {
      name: 'cache',
      aliases: [],
      syntax: '/cache <status | purge <bucket|all-images>>',
      example: '/cache status',
      category: 'Admin & Sync',
      requiresArg: false,
      description: 'Inspect cache bucket disk usage or safely purge cached images (with confirmation).'
    },
    {
      name: 'prewarm',
      aliases: [],
      syntax: '/prewarm <status | start [covers|clips|both] [limit] | cancel>',
      example: '/prewarm start both 25',
      category: 'Admin & Sync',
      requiresArg: false,
      description: 'Start, monitor, or cancel sequential catalog artwork pre-warming.'
    },
    {
      name: 'posture',
      aliases: ['security'],
      syntax: '/posture',
      example: '/posture',
      category: 'Admin & Sync',
      requiresArg: false,
      description: 'Show security posture flags (never displays secret values).'
    },
    {
      name: 'audit',
      aliases: ['logs'],
      syntax: '/audit [all|config|cache|ai|auth] [limit]',
      example: '/audit cache 10',
      category: 'Admin & Sync',
      requiresArg: false,
      description: 'View recent secret-scrubbed admin & security audit log entries.'
    },
    {
      name: 'dlq',
      aliases: [],
      syntax: '/dlq [status | clear]',
      example: '/dlq status',
      category: 'Admin & Sync',
      requiresArg: false,
      description: 'Inspect or clear failed AI background jobs in the dead-letter queue.'
    },
    {
      name: 'admin',
      aliases: ['cms'],
      syntax: '/admin [dashboard|sets|models|storage|cache|scrapers|ai|prefs|vaultHealth|api|docs]',
      example: '/admin docs',
      category: 'Admin & Sync',
      requiresArg: false,
      description: 'Open the Admin Console directly on a specific tab.'
    }
  ];

  if (isTwistysVault(studio, vaultRoot)) {
    base.push(
      {
        name: 'totm',
        aliases: ['treat'],
        syntax: '/totm [YYYY | YYYY-YYYY | YYYY-MM | month YYYY | name | owned | missing | all]',
        example: '/totm 2020-2024',
        category: 'Twistys Awards',
        requiresArg: false,
        description: 'List Twistys Treats of the Month with year, range, month, performer, or availability filters.'
      },
      {
        name: 'toty',
        aliases: [],
        syntax: '/toty [YYYY | YYYY-YYYY | name | owned | missing | all]',
        example: '/toty 2018-2025',
        category: 'Twistys Awards',
        requiresArg: false,
        description: 'List Twistys Treats of the Year winners with year, range, performer, or availability filters.'
      }
    );
  }

  return base;
}

const VALID_ADMIN_TABS = new Set([
  'dashboard', 'sets', 'models', 'storage', 'cache', 'scrapers', 'ai', 'prefs', 'vaultHealth', 'api', 'docs'
]);

function createExtendedCommandHandlers({ studio, vaultRoot, labels, awardsLoader = null }) {
  const detailsDir = resolveDetailsDir(vaultRoot);
  const relRouteBase = String(labels?.releaseRoute || '#/sets/').replace(/\/$/, '') || '#/sets';
  const perfRouteBase = String(labels?.performerRoute || '#/models/').replace(/\/$/, '') || '#/models';

  function loadTwistysAwards() {
    if (typeof awardsLoader === 'function') {
      return awardsLoader();
    }
    try {
      const twistysProvider = require(path.join(path.resolve(__dirname, '..'), 'TwistysArchive', 'server', 'providers', 'twistys'));
      if (twistysProvider && typeof twistysProvider.getAwardsMatrixSync === 'function') {
        return twistysProvider.getAwardsMatrixSync();
      }
    } catch (_) {}
    return [];
  }

  function parseAwardFilter(rawArgs) {
    const tokens = sanitizeText(rawArgs, 120).split(/\s+/).filter(Boolean);
    const filter = {
      yearStart: null,
      yearEnd: null,
      month: null,
      availability: 'all',
      showAll: false,
      nameParts: []
    };

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const lower = tok.toLowerCase();

      if (lower === 'missing' || lower === 'unarchived') {
        filter.availability = 'missing';
      } else if (lower === 'owned' || lower === 'local' || lower === 'archived') {
        filter.availability = 'owned';
      } else if (lower === 'all') {
        filter.showAll = true;
      } else if (/^(\d{4})\s*[-–]\s*(\d{4})$/.test(lower)) {
        const m = lower.match(/^(\d{4})\s*[-–]\s*(\d{4})$/);
        const a = Number.parseInt(m[1], 10);
        const b = Number.parseInt(m[2], 10);
        filter.yearStart = Math.min(a, b);
        filter.yearEnd = Math.max(a, b);
      } else if (/^(\d{4})[-/](\d{1,2})$/.test(lower)) {
        const m = lower.match(/^(\d{4})[-/](\d{1,2})$/);
        filter.yearStart = Number.parseInt(m[1], 10);
        filter.yearEnd = filter.yearStart;
        const mo = Number.parseInt(m[2], 10);
        if (mo >= 1 && mo <= 12) filter.month = mo;
      } else if (/^\d{4}$/.test(lower)) {
        const y = Number.parseInt(lower, 10);
        if (y >= 1995 && y <= 2100) {
          if (filter.yearStart == null) {
            filter.yearStart = y;
            filter.yearEnd = y;
          } else {
            filter.yearEnd = Math.max(filter.yearStart, y);
            filter.yearStart = Math.min(filter.yearStart, y);
          }
        }
      } else if (MONTH_LOOKUP[lower]) {
        filter.month = MONTH_LOOKUP[lower];
      } else if (lower !== 'from' && lower !== 'to' && lower !== 'in' && lower !== 'of') {
        filter.nameParts.push(tok);
      }
    }

    filter.nameQuery = filter.nameParts.join(' ').trim().toLowerCase();
    return filter;
  }

  function runTwistysAwardCommand(kind, args) {
    if (!isTwistysVault(studio, vaultRoot) && typeof awardsLoader !== 'function') {
      return {
        reply: `\`/${kind}\` is specific to the **Twistys Archive** vault.`,
        cards: []
      };
    }

    const label = kind === 'toty' ? 'Treat of the Year (TOTY)' : 'Treat of the Month (TOTM)';
    const allAwards = Array.isArray(loadTwistysAwards()) ? loadTwistysAwards() : [];
    const pool = allAwards.filter((a) => a && (kind === 'toty' ? a.type === 'toty' : (a.type === 'totm' || a.type === 'toty')));

    if (!pool.length) {
      return {
        reply: `No **${label}** awards are cached yet on Twistys Archive. Sync the catalog first and try again.`,
        cards: []
      };
    }

    const f = parseAwardFilter(args);
    let matches = pool.filter((a) => {
      const y = Number(a.year) || 0;
      if (f.yearStart != null && y < f.yearStart) return false;
      if (f.yearEnd != null && y > f.yearEnd) return false;
      if (kind === 'totm' && f.month != null && Number(a.month) !== f.month) return false;
      if (f.availability === 'missing' && !a.is_missing) return false;
      if (f.availability === 'owned' && a.is_missing) return false;
      if (f.nameQuery) {
        const hay = `${a.model_name || ''} ${a.title || ''}`.toLowerCase();
        if (!hay.includes(f.nameQuery)) return false;
      }
      return true;
    });

    matches.sort((a, b) => (Number(b.year || 0) - Number(a.year || 0)) || (Number(b.month || 0) - Number(a.month || 0)));

    const cap = f.showAll ? 40 : (f.yearStart != null ? 24 : 12);
    const filterDesc = [
      f.yearStart != null ? (f.yearStart === f.yearEnd ? `${f.yearStart}` : `${f.yearStart}–${f.yearEnd}`) : '',
      kind === 'totm' && f.month != null ? MONTH_NAMES[f.month - 1] : '',
      f.availability !== 'all' ? f.availability : '',
      f.nameQuery ? `"${f.nameQuery}"` : ''
    ].filter(Boolean).join(', ');

    if (!matches.length) {
      return {
        reply: `No **${label}** winners matched${filterDesc ? ` (**${filterDesc}**)` : ''}.`,
        cards: []
      };
    }

    const shown = matches.slice(0, cap);
    const lines = [
      `**${label}**${filterDesc ? ` — *${filterDesc}*` : ''} (${matches.length} found${matches.length > shown.length ? `, showing ${shown.length}` : ''}):`
    ];
    for (const a of shown) {
      const dateStr = (kind === 'totm' && a.month >= 1 && a.month <= 12)
        ? `${MONTH_NAMES[a.month - 1]} ${a.year}`
        : `${a.year}`;
      const badge = a.type === 'toty' && kind === 'totm' ? ' · 🏆 TOTY' : '';
      const status = a.is_missing ? ' *(Missing)*' : ' *(Owned)*';
      lines.push(`- **${dateStr}** — **${sanitizeText(a.model_name || 'Unknown', 80)}**${badge}${a.title ? ` · ${sanitizeText(a.title, 80)}` : ''}${status}`);
    }
    if (matches.length > shown.length) {
      lines.push(`_…and ${matches.length - shown.length} more. Try narrowing by year range (e.g. \`/${kind} 2020-2024\`) or add \`all\`._`);
    }

    const cards = shown.slice(0, 8).map((a) => ({
      type: a.model_slug ? 'performer' : 'release',
      title: `${a.model_name || a.title || 'Winner'}`,
      subtitle: `${(kind === 'totm' && a.month >= 1 && a.month <= 12) ? `${MONTH_NAMES[a.month - 1]} ` : ''}${a.year}${a.type === 'toty' ? ' · TOTY' : ' · TOTM'}`,
      image: a.model_avatar || a.cover_image || a.set_cover || '',
      href: a.set_slug ? `${relRouteBase}/${a.set_slug}` : (a.model_slug ? `${perfRouteBase}/${a.model_slug}` : '#/models')
    }));

    return { reply: lines.join('\n'), cards };
  }

  function parseSetNumber(raw) {
    const m = String(raw || '').match(/(\d{1,6})/);
    return m ? Number.parseInt(m[1], 10) : 0;
  }

  function runSceneOrClipsCommand(args, { showThumbs = false } = {}) {
    const setNum = parseSetNumber(args);
    if (!setNum) {
      return {
        reply: `Specify a release number, e.g. \`/${showThumbs ? 'clips' : 'scene'} 2096\`.`,
        cards: []
      };
    }
    const detail = readCollectionDetail(detailsDir, setNum);
    if (!detail) {
      return {
        reply: `No cached scene/clip metadata found for release **#${setNum}** yet.`,
        cards: []
      };
    }
    const clips = extractClipsWithLabels(detail, setNum);
    const totalSec = clips.reduce((sum, c) => sum + c.durationSec, 0);
    const title = sanitizeText(detail.title || detail.name || `Release #${setNum}`, 120);
    const header = `**#${setNum} — ${title}** (${clips.length} clip${clips.length === 1 ? '' : 's'}${totalSec ? ` · ${formatSeconds(totalSec)}` : ''})`;

    if (!clips.length) {
      return { reply: `${header}\nNo active clip entries in cached metadata.`, cards: [] };
    }

    const lines = [header];
    for (const c of clips.slice(0, 20)) {
      const meta = [c.timestamp, c.durationFormatted].filter(Boolean).join(' · ');
      lines.push(`- **${c.label}**${meta ? ` (${meta})` : ''}${!showThumbs && c.synopsis ? ` — ${c.synopsis.slice(0, 90)}` : ''}`);
    }
    if (clips.length > 20) lines.push(`_…and ${clips.length - 20} more clips._`);

    const cards = showThumbs
      ? clips.slice(0, 8).map((c) => ({
          type: 'release',
          title: c.label,
          subtitle: [c.timestamp, c.durationFormatted].filter(Boolean).join(' · ') || `Set #${setNum}`,
          image: c.thumbUrl,
          href: `${relRouteBase}/${setNum}`
        }))
      : [];

    return { reply: lines.join('\n'), cards };
  }

  function runFindClipCommand(args) {
    const kw = sanitizeText(args, 80).toLowerCase();
    if (!kw) {
      return { reply: 'Provide a keyword to search clip titles/descriptions, e.g. `/findclip pool`.', cards: [] };
    }
    if (!detailsDir || !fs.existsSync(detailsDir)) {
      return { reply: 'No cached collection details directory found on this vault.', cards: [] };
    }

    const files = fs.readdirSync(detailsDir)
      .filter((f) => /^\d+\.json$/.test(f))
      .sort((a, b) => Number.parseInt(b, 10) - Number.parseInt(a, 10))
      .slice(0, 400);

    const hits = [];
    for (const file of files) {
      const setNum = Number.parseInt(file, 10);
      const detail = readCollectionDetail(detailsDir, setNum);
      if (!detail) continue;
      const clips = extractClipsWithLabels(detail, setNum);
      for (const c of clips) {
        if (`${c.label} ${c.title} ${c.synopsis}`.toLowerCase().includes(kw)) {
          hits.push({ setNum, releaseTitle: sanitizeText(detail.title || `#${setNum}`, 80), ...c });
          if (hits.length >= 10) break;
        }
      }
      if (hits.length >= 10) break;
    }

    if (!hits.length) {
      return { reply: `No cached clips matched **"${sanitizeText(args, 60)}"**.`, cards: [] };
    }

    const lines = [`Found **${hits.length}** clip match${hits.length === 1 ? '' : 'es'} for **"${sanitizeText(args, 60)}"**:`];
    for (const h of hits) {
      lines.push(`- **#${h.setNum} · ${h.label}**${h.durationFormatted ? ` (${h.durationFormatted})` : ''}`);
    }
    const cards = hits.slice(0, 6).map((h) => ({
      type: 'release',
      title: `#${h.setNum} · ${h.label}`,
      subtitle: [h.releaseTitle, h.durationFormatted].filter(Boolean).join(' · '),
      image: h.thumbUrl,
      href: `${relRouteBase}/${h.setNum}`
    }));
    return { reply: lines.join('\n'), cards };
  }

  function runRuntimeCommand(args) {
    const raw = sanitizeText(args, 40);
    if (!raw) {
      return { reply: 'Usage: `/runtime <set#>` for exact clip sum, or `/runtime <min>-<max>` (minutes).', cards: [] };
    }

    const rangeMatch = raw.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (rangeMatch && detailsDir && fs.existsSync(detailsDir)) {
      const minSec = Number.parseInt(rangeMatch[1], 10) * 60;
      const maxSec = Number.parseInt(rangeMatch[2], 10) * 60;
      const files = fs.readdirSync(detailsDir)
        .filter((f) => /^\d+\.json$/.test(f))
        .sort((a, b) => Number.parseInt(b, 10) - Number.parseInt(a, 10))
        .slice(0, 400);
      const matches = [];
      for (const f of files) {
        const setNum = Number.parseInt(f, 10);
        const detail = readCollectionDetail(detailsDir, setNum);
        if (!detail) continue;
        const clips = extractClipsWithLabels(detail, setNum);
        const total = clips.reduce((s, c) => s + c.durationSec, 0);
        if (total >= minSec && total <= maxSec) {
          matches.push({ setNum, title: sanitizeText(detail.title || `#${setNum}`, 80), total, clipCount: clips.length });
          if (matches.length >= 10) break;
        }
      }
      if (!matches.length) {
        return { reply: `No cached videos found between **${rangeMatch[1]}** and **${rangeMatch[2]}** minutes.`, cards: [] };
      }
      return {
        reply: [
          `Cached videos between **${rangeMatch[1]}–${rangeMatch[2]} min**:`,
          ...matches.map((m) => `- **#${m.setNum} — ${m.title}** · ${formatSeconds(m.total)} (${m.clipCount} clips)`)
        ].join('\n'),
        cards: []
      };
    }

    const setNum = parseSetNumber(raw);
    if (!setNum) {
      return { reply: 'Usage: `/runtime <set#>` or `/runtime <min>-<max>`.', cards: [] };
    }
    const detail = readCollectionDetail(detailsDir, setNum);
    if (!detail) {
      return { reply: `No cached metadata found for release **#${setNum}**.`, cards: [] };
    }
    const clips = extractClipsWithLabels(detail, setNum);
    const total = clips.reduce((s, c) => s + c.durationSec, 0);
    return {
      reply: [
        `**#${setNum}** exact runtime breakdown: **${formatSeconds(total) || '0:00'}** across **${clips.length}** clip(s).`,
        ...clips.map((c) => `- ${c.label}: **${c.durationFormatted || 'unknown'}**`)
      ].join('\n'),
      cards: []
    };
  }

  function runSyncCommand(args) {
    const raw = sanitizeText(args, 100);
    const parts = raw.split(/\s+/).filter(Boolean);
    const sub = (parts[0] || 'status').toLowerCase();
    const rest = parts.slice(1).join(' ').trim();

    if (sub === 'help' || sub === 'list') {
      return {
        reply: [
          '**`/sync` subcommands:**',
          '- `/sync status` — metadata sync status',
          '- `/sync models` — sync performer links & profiles',
          '- `/sync model <id|name>` — sync one performer',
          '- `/sync bios` — batch enrich bios, measurements & traits',
          '- `/sync bio <name>` — look up one performer bio',
          '- `/sync dates` · `/sync covers` · `/sync synopses` · `/sync durations` · `/sync sizes`',
          '- `/sync catalog` · `/sync all` · `/sync test stashdb`'
        ].join('\n'),
        cards: []
      };
    }

    const simpleMap = {
      status: { method: 'GET', endpoint: '/api/metadata/status', title: 'Metadata Sync Status' },
      models: { method: 'POST', endpoint: '/api/metadata/sync-performers', title: 'Sync Performers & Profiles' },
      performers: { method: 'POST', endpoint: '/api/metadata/sync-performers', title: 'Sync Performers & Profiles' },
      bios: { method: 'POST', endpoint: '/api/performers/enrich-all', title: 'Batch Enrich Performer Bios' },
      dates: { method: 'POST', endpoint: '/api/metadata/sync-dates', title: 'Sync Release Dates & Locations' },
      covers: { method: 'POST', endpoint: '/api/metadata/sync-covers', title: 'Sync Release Covers' },
      synopses: { method: 'POST', endpoint: '/api/metadata/sync-synopses', title: 'Sync Synopses' },
      durations: { method: 'POST', endpoint: '/api/catalog/exact-durations', title: 'Refresh Exact Clip Durations' },
      sizes: { method: 'POST', endpoint: '/api/catalog/scrape-sizes', title: 'Scrape Official File Sizes' },
      catalog: { method: 'POST', endpoint: '/api/metadata/refresh-catalog', title: 'Refresh Official Catalog' },
      all: { method: 'POST', endpoint: '/api/metadata/autosync/run', title: 'Run Full Auto-Sync' }
    };

    if (simpleMap[sub]) {
      const target = simpleMap[sub];
      return {
        reply: `${target.method === 'GET' ? 'Checking' : 'Running'} **${target.title}**…`,
        cards: [],
        actions: [{
          type: 'admin_api',
          method: target.method,
          endpoint: target.endpoint,
          title: target.title,
          label: target.title
        }]
      };
    }

    if (sub === 'bio' && rest) {
      return {
        reply: `Looking up bio & external metadata for **${rest}**…`,
        cards: [],
        actions: [{
          type: 'admin_api',
          method: 'GET',
          endpoint: `/api/performers/lookup?name=${encodeURIComponent(rest)}`,
          title: `Performer Lookup: ${rest}`,
          label: `Lookup ${rest}`
        }]
      };
    }

    if (sub === 'model' && rest) {
      return {
        reply: `Syncing studio profile for **${rest}**…`,
        cards: [],
        actions: [{
          type: 'admin_api',
          method: 'POST',
          endpoint: `/api/models/${encodeURIComponent(rest)}/sync-itc`,
          title: `Sync Performer: ${rest}`,
          label: `Sync ${rest}`
        }]
      };
    }

    if (sub === 'test' && /^stashdb$/i.test(rest)) {
      return {
        reply: 'Testing **StashDB** connectivity…',
        cards: [],
        actions: [{
          type: 'admin_api',
          method: 'GET',
          endpoint: '/api/stashdb/test',
          title: 'StashDB Connection Test',
          label: 'Test StashDB'
        }]
      };
    }

    return {
      reply: `Unknown \`/sync\` subcommand \`${sub}\`. Try \`/sync help\` to list all supported sync tasks.`,
      cards: []
    };
  }

  function runCacheCommand(args) {
    const parts = sanitizeText(args, 80).split(/\s+/).filter(Boolean);
    const sub = (parts[0] || 'status').toLowerCase();
    if (sub === 'purge') {
      const bucketId = sanitizeText(parts[1] || '', 40);
      if (!bucketId) {
        return { reply: 'Specify a cache bucket id, e.g. `/cache purge clip_thumbs` or `/cache purge all-images`.', cards: [] };
      }
      return {
        reply: `Requesting confirmation to purge cache bucket **${bucketId}**…`,
        cards: [],
        actions: [{
          type: 'admin_api',
          method: 'POST',
          endpoint: '/api/admin/cache/purge',
          body: { bucketId },
          title: `Purge Cache: ${bucketId}`,
          confirmMessage: `Delete cached files inside "${bucketId}"? Original media files and database rows are untouched.`,
          danger: true,
          label: `Purge ${bucketId}`
        }]
      };
    }
    return {
      reply: 'Checking live cache bucket disk usage…',
      cards: [],
      actions: [{
        type: 'admin_api',
        method: 'GET',
        endpoint: '/api/admin/cache/stats',
        title: 'Cache Usage Summary',
        label: 'Cache Status'
      }]
    };
  }

  function runPrewarmCommand(args) {
    const parts = sanitizeText(args, 60).split(/\s+/).filter(Boolean);
    const sub = (parts[0] || 'status').toLowerCase();
    if (sub === 'cancel' || sub === 'stop') {
      return {
        reply: 'Requesting pre-warm job cancellation…',
        cards: [],
        actions: [{
          type: 'admin_api',
          method: 'POST',
          endpoint: '/api/admin/cache/prewarm/cancel',
          title: 'Cancel Pre-Warm',
          label: 'Cancel Pre-Warm'
        }]
      };
    }
    if (sub === 'start') {
      const rawTarget = (parts[1] || 'both').toLowerCase();
      const targets = rawTarget === 'covers' ? ['covers'] : (rawTarget === 'clips' || rawTarget === 'clip_thumbs' ? ['clip_thumbs'] : ['covers', 'clip_thumbs']);
      const limit = Math.min(Math.max(1, Number.parseInt(parts[2] || '25', 10) || 25), 100);
      return {
        reply: `Starting sequential artwork pre-warm (${targets.join(', ')}, latest ${limit} releases)…`,
        cards: [],
        actions: [{
          type: 'admin_api',
          method: 'POST',
          endpoint: '/api/admin/cache/prewarm/start',
          body: { targets, limit },
          title: 'Start Artwork Pre-Warm',
          label: 'Pre-Warm Started'
        }]
      };
    }
    return {
      reply: 'Checking artwork pre-warm runner status…',
      cards: [],
      actions: [{
        type: 'admin_api',
        method: 'GET',
        endpoint: '/api/admin/cache/prewarm/status',
        title: 'Pre-Warm Status',
        label: 'Pre-Warm Status'
      }]
    };
  }

  function runPostureCommand() {
    return {
      reply: 'Loading security posture flags (no secret values shown)…',
      cards: [],
      actions: [{
        type: 'admin_api',
        method: 'GET',
        endpoint: '/api/admin/security/posture',
        title: 'Security Posture',
        label: 'Security Posture'
      }]
    };
  }

  function runAuditCommand(args) {
    const parts = sanitizeText(args, 40).split(/\s+/).filter(Boolean);
    const cat = (parts[0] && ['all', 'config', 'cache', 'ai', 'auth'].includes(parts[0].toLowerCase())) ? parts[0].toLowerCase() : 'all';
    const limit = Math.min(Math.max(1, Number.parseInt(parts[1] || (parts[0] && /^\d+$/.test(parts[0]) ? parts[0] : '15'), 10) || 15), 50);
    const q = cat === 'all' ? `?limit=${limit}` : `?category=${encodeURIComponent(cat)}&limit=${limit}`;
    return {
      reply: `Fetching latest **${limit}** audit log entries (${cat})…`,
      cards: [],
      actions: [{
        type: 'admin_api',
        method: 'GET',
        endpoint: `/api/admin/audit${q}`,
        title: `Audit Log (${cat})`,
        label: 'Audit Log'
      }]
    };
  }

  function runDlqCommand(args) {
    const sub = sanitizeText(args, 20).toLowerCase();
    if (sub === 'clear') {
      return {
        reply: 'Requesting confirmation to clear AI dead-letter queue…',
        cards: [],
        actions: [{
          type: 'admin_api',
          method: 'POST',
          endpoint: '/api/admin/ai/dlq/clear',
          title: 'Clear AI Dead-Letter Queue',
          confirmMessage: 'Clear all failed job records from ai_dlq.jsonl?',
          danger: true,
          label: 'Clear DLQ'
        }]
      };
    }
    return {
      reply: 'Loading AI dead-letter queue…',
      cards: [],
      actions: [{
        type: 'admin_api',
        method: 'GET',
        endpoint: '/api/admin/ai/dlq',
        title: 'AI Dead-Letter Queue',
        label: 'DLQ Status'
      }]
    };
  }

  function runAdminTabCommand(args) {
    const raw = sanitizeText(args, 30).replace(/[^a-z]/gi, '');
    const match = Array.from(VALID_ADMIN_TABS).find((t) => t.toLowerCase() === raw.toLowerCase()) || 'dashboard';
    return {
      reply: `Opening Admin Console on **${match}** tab for **${studio?.name || 'this vault'}**.`,
      cards: [],
      actions: [{
        type: 'open_admin',
        tab: match,
        label: `Open Admin: ${match}`
      }]
    };
  }

  function execute(command, args) {
    switch (command) {
      case 'scene': return runSceneOrClipsCommand(args, { showThumbs: false });
      case 'clips': return runSceneOrClipsCommand(args, { showThumbs: true });
      case 'findclip': return runFindClipCommand(args);
      case 'runtime': return runRuntimeCommand(args);
      case 'play': {
        const target = sanitizeText(args, 80);
        if (!target) return { reply: 'Usage: `/play <clip# | scene.clip | title>`', cards: [] };
        return {
          reply: `Jumping active player to **${target}**…`,
          cards: [],
          actions: [{ type: 'play_chapter', target, label: `Play ${target}` }]
        };
      }
      case 'seek': {
        const ts = sanitizeText(args, 16);
        if (!/^\d{1,2}:\d{2}(?::\d{2})?$/.test(ts)) {
          return { reply: 'Usage: `/seek <mm:ss>` or `/seek <hh:mm:ss>`.', cards: [] };
        }
        return {
          reply: `Seeking player to **${ts}**…`,
          cards: [],
          actions: [{ type: 'seek_video', timestamp: ts, label: `Seek ${ts}` }]
        };
      }
      case 'nextclip':
        return { reply: 'Skipping to next clip…', cards: [], actions: [{ type: 'step_clip', dir: 1, label: 'Next Clip' }] };
      case 'prevclip':
        return { reply: 'Going to previous clip…', cards: [], actions: [{ type: 'step_clip', dir: -1, label: 'Previous Clip' }] };
      case 'next':
        return { reply: 'Opening next release…', cards: [], actions: [{ type: 'step_release', dir: 1, label: 'Next Release' }] };
      case 'prev':
        return { reply: 'Opening previous release…', cards: [], actions: [{ type: 'step_release', dir: -1, label: 'Previous Release' }] };
      case 'navmode': {
        const mode = sanitizeText(args, 20).toLowerCase();
        if (!['auto', 'browse', 'performer'].includes(mode)) {
          return { reply: 'Usage: `/navmode <auto|browse|performer>`.', cards: [] };
        }
        return {
          reply: `Switched Previous/Next navigation mode to **${mode}**.`,
          cards: [],
          actions: [{ type: 'set_nav_mode', mode, label: `Nav mode: ${mode}` }]
        };
      }
      case 'sync': return runSyncCommand(args);
      case 'cache': return runCacheCommand(args);
      case 'prewarm': return runPrewarmCommand(args);
      case 'posture': return runPostureCommand();
      case 'audit': return runAuditCommand(args);
      case 'dlq': return runDlqCommand(args);
      case 'admin': return runAdminTabCommand(args);
      case 'totm': return runTwistysAwardCommand('totm', args);
      case 'toty': return runTwistysAwardCommand('toty', args);
      default: return null;
    }
  }

  return { execute, runSceneOrClipsCommand, runFindClipCommand, runRuntimeCommand, runSyncCommand, runCacheCommand, runPrewarmCommand, runTwistysAwardCommand, parseAwardFilter };
}

module.exports = {
  getExtendedCommandCatalog,
  createExtendedCommandHandlers,
  isTwistysVault,
  formatSeconds,
  cleanClipTitle,
  extractClipsWithLabels
};
