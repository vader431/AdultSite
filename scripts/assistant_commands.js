/**
 * StudioSites Shared Archive Assistant Command Registry & Execution Engine (All 9 Vaults)
 *
 * Provides:
 *  - Unified COMMAND_REGISTRY for slash autocomplete & /help across all 9 vaults
 *  - Deterministic command parser supporting slash commands (/bust, /whois, /collections of ..., /open, /theme)
 *    and high-confidence natural-language aliases
 *  - Schema-tolerant, strictly read-only SQLite attribute & relational query handlers
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  getExtendedCommandCatalog,
  createExtendedCommandHandlers
} = require('./assistant_extended_commands');

const CUP_RANK = {
  AA: 0,
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  DD: 5,
  E: 5,
  DDD: 6,
  F: 6,
  DDDD: 7,
  G: 7,
  H: 8,
  I: 9,
  J: 10
};

const VALID_THEME_MAP = {
  'fluent dark': 'theme-fluent-dark',
  'fluent-dark': 'theme-fluent-dark',
  fluent: 'theme-fluent-dark',
  dark: 'theme-fluent-dark',
  'fluent light': 'theme-fluent-light',
  'fluent-light': 'theme-fluent-light',
  light: 'theme-fluent-light',
  'fluent system': 'theme-fluent-system',
  'fluent-system': 'theme-fluent-system',
  system: 'theme-fluent-system',
  auto: 'theme-fluent-system',
  nexora: 'theme-nexora',
  gold: 'theme-gold',
  luxury: 'theme-gold',
  'minimal light': 'theme-light',
  'minimal studio light': 'theme-light',
  porcelain: 'theme-light',
  ruby: 'theme-ruby',
  velvet: 'theme-ruby',
  cyber: 'theme-cyber',
  obsidian: 'theme-cyber',
  emerald: 'theme-emerald',
  jade: 'theme-emerald',
  sapphire: 'theme-sapphire',
  abyss: 'theme-sapphire'
};

const THEME_LABELS = {
  'theme-fluent-dark': 'Fluent Dark',
  'theme-fluent-light': 'Fluent Light',
  'theme-fluent-system': 'Fluent System',
  'theme-nexora': 'Nexora Dark',
  'theme-gold': 'Gold Luxury',
  'theme-light': 'Minimal Studio Light',
  'theme-ruby': 'Ruby Velvet',
  'theme-cyber': 'Cyber Obsidian',
  'theme-emerald': 'Emerald Matrix',
  'theme-sapphire': 'Sapphire Abyss'
};



function sanitizeText(val, maxLen = 220) {
  const s = String(val ?? '').replace(/\s+/g, ' ').trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function capFirst(str) {
  const s = String(str ?? '');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function formatHeightSpec(rawVal) {
  const clean = String(rawVal || '').trim();
  if (!clean) return '';
  if (/^\d{2,3}(?:\.\d+)?$/.test(clean)) {
    const cm = Math.round(Number(clean));
    if (cm >= 120 && cm <= 220) {
      const totalIn = Math.round(cm / 2.54);
      const ft = Math.floor(totalIn / 12);
      const remIn = totalIn % 12;
      return `${cm} cm (${ft}'${remIn}")`;
    }
  }
  return clean;
}

function formatWeightSpec(rawVal) {
  const clean = String(rawVal || '').trim();
  if (!clean) return '';
  if (/^\d{2,3}(?:\.\d+)?$/.test(clean)) {
    const kg = Math.round(Number(clean));
    if (kg >= 35 && kg <= 140) {
      const lbs = Math.round(kg * 2.20462);
      return `${kg} kg (${lbs} lbs)`;
    }
  }
  return clean;
}

function isBoilerplateBio(rawBio) {
  const clean = String(rawBio || '').trim();
  if (!clean) return true;
  return /^official\s+.+\s+resident\s+studio\s+(?:performer|model|star)\.?$/i.test(clean)
    || /^featured\s+.+\s+(?:performer|model)\.?$/i.test(clean);
}

function formatPerformerBioReply(p, { studio, labels }) {
  const perfLabelTitle = capFirst(labels.performerSingular || 'performer');
  const relList = Array.isArray(p.recentReleases) ? p.recentReleases : [];
  const years = relList.map(r => r.year).filter(Boolean).sort();
  const earliestYear = p.firstYear || years[0] || '';
  const latestYear = p.lastYear || years[years.length - 1] || '';
  const spanText = earliestYear && latestYear && earliestYear !== latestYear
    ? `${earliestYear}–${latestYear}`
    : (earliestYear || latestYear || '');
  const locations = Array.from(new Set(relList.map(r => r.location).filter(Boolean))).slice(0, 3);
  const countNum = Number(p.totalReleases || p.releaseCount || relList.length || 0);

  const lines = [`**${perfLabelTitle} Biography — ${p.name}**`];

  const introSentences = [];
  const originClause = p.country ? ` from **${p.country}**` : '';
  const aliasClause = p.aliases ? ` (also credited as *${p.aliases}*)` : '';
  if (countNum > 0) {
    const relUnit = countNum === 1 ? labels.releaseSingular : labels.releasePlural;
    const spanClause = spanText ? ` spanning ${spanText}` : '';
    introSentences.push(
      `**${p.name}**${aliasClause} is a featured **${studio.name}** ${labels.performerSingular}${originClause}, with **${countNum}** cataloged ${relUnit}${spanClause}.`
    );
  } else {
    introSentences.push(
      `**${p.name}**${aliasClause} is a featured **${studio.name}** ${labels.performerSingular}${originClause}.`
    );
  }

  if (locations.length > 0) {
    introSentences.push(`Her catalog includes shoots filmed in ${locations.join(', ')}.`);
  }

  if (p.bio && !isBoilerplateBio(p.bio)) {
    introSentences.push(p.bio);
  }

  lines.push(introSentences.join(' '));

  const vitalParts = [];
  if (p.measurements) vitalParts.push(`Measurements **${p.measurements}**`);
  const fmtHeight = formatHeightSpec(p.height);
  if (fmtHeight) vitalParts.push(`Height **${fmtHeight}**`);
  const fmtWeight = formatWeightSpec(p.weight);
  if (fmtWeight) vitalParts.push(`Weight **${fmtWeight}**`);
  if (p.ethnicity) vitalParts.push(`Ethnicity **${p.ethnicity}**`);
  if (p.hairColor) vitalParts.push(`Hair **${p.hairColor}**`);
  if (p.eyeColor) vitalParts.push(`Eyes **${p.eyeColor}**`);
  if (p.rating) vitalParts.push(`Rating **★ ${p.rating}**`);
  if (vitalParts.length > 0) {
    lines.push(`**Profile Highlights:** ${vitalParts.join(' · ')}`);
  }

  if (relList.length > 0) {
    const perfNameEsc = p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const genericTitleRe = new RegExp(`^#?\\d+\\s+${perfNameEsc}$`, 'i');
    const descriptive = relList.filter(r => r.title && !genericTitleRe.test(String(r.title).trim()));
    if (descriptive.length > 0) {
      const picked = descriptive.slice(0, 3).map(r => `**${r.title}**${r.year ? ` (${r.year})` : ''}`);
      const joined = picked.length > 1
        ? `${picked.slice(0, -1).join(', ')} and ${picked[picked.length - 1]}`
        : picked[0];
      lines.push(`Notable appearances include ${joined}. Use \`/releases ${p.name}\` to browse her full filmography.`);
    } else {
      lines.push(`Use \`/releases ${p.name}\` to browse all ${countNum > 0 ? countNum : ''} ${labels.releasePlural}, or open her full profile card below.`);
    }
  }

  return lines.join('\n');
}

function computeAgeYears(birthdate, deathdate = '') {
  const b = String(birthdate || '').trim();
  const bm = b.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!bm) return null;
  const by = Number.parseInt(bm[1], 10);
  const bmo = Number.parseInt(bm[2], 10);
  const bd = Number.parseInt(bm[3], 10);
  if (!Number.isFinite(by) || by < 1940 || by > 2020) return null;

  let refY;
  let refM;
  let refD;
  const d = String(deathdate || '').trim();
  const dm = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dm) {
    refY = Number.parseInt(dm[1], 10);
    refM = Number.parseInt(dm[2], 10);
    refD = Number.parseInt(dm[3], 10);
  } else {
    const now = new Date();
    refY = now.getUTCFullYear();
    refM = now.getUTCMonth() + 1;
    refD = now.getUTCDate();
  }

  let age = refY - by;
  if (refM < bmo || (refM === bmo && refD < bd)) age -= 1;
  return age >= 18 && age <= 99 ? age : null;
}

function parseMeasurementString(raw) {
  const text = String(raw || '').trim().toUpperCase();
  if (!text) return null;

  // Pattern 1: 34D-24-35 or 34DD/25/36 or 34D
  const usMatch = text.match(/(\d{2})\s*(AA|DDDD|DDD|DD|[A-J])(?:\s*[-/x\s]\s*(\d{2})(?:\s*[-/x\s]\s*(\d{2}))?)?/);
  if (usMatch) {
    const band = Number.parseInt(usMatch[1], 10);
    const cupRaw = usMatch[2];
    const cupRank = Object.prototype.hasOwnProperty.call(CUP_RANK, cupRaw) ? CUP_RANK[cupRaw] : null;
    const waist = usMatch[3] ? Number.parseInt(usMatch[3], 10) : null;
    const hip = usMatch[4] ? Number.parseInt(usMatch[4], 10) : null;
    return { band, cupRaw, cupRank, waist, hip, raw: text };
  }

  // Pattern 2: Standalone cup reference like "C cup"
  const cupOnly = text.match(/\b(AA|DDDD|DDD|DD|[A-J])\s*(?:CUP)?\b/);
  if (cupOnly && Object.prototype.hasOwnProperty.call(CUP_RANK, cupOnly[1])) {
    return { band: null, cupRaw: cupOnly[1], cupRank: CUP_RANK[cupOnly[1]], waist: null, hip: null, raw: text };
  }

  // Pattern 3: Pure metric/inches 3-part like 86-60-90
  const triMatch = text.match(/(\d{2,3})\s*[-/x\s]\s*(\d{2})\s*[-/x\s]\s*(\d{2,3})/);
  if (triMatch) {
    return {
      band: Number.parseInt(triMatch[1], 10),
      cupRaw: '',
      cupRank: null,
      waist: Number.parseInt(triMatch[2], 10),
      hip: Number.parseInt(triMatch[3], 10),
      raw: text
    };
  }

  return null;
}

function cupLetterToRank(token) {
  const clean = String(token || '').trim().toUpperCase().replace(/CUP/g, '').trim();
  if (Object.prototype.hasOwnProperty.call(CUP_RANK, clean)) {
    return { cup: clean, rank: CUP_RANK[clean] };
  }
  return null;
}

function parseBustQuery(rawQuery) {
  const q = String(rawQuery || '').trim().toUpperCase();
  if (!q) return null;

  // Presets
  if (/^(SMALL|PETITE|SLIM)$/.test(q)) return { minRank: 0, maxRank: 2, label: 'AA–B cup' };
  if (/^(MEDIUM|AVERAGE)$/.test(q)) return { minRank: 3, maxRank: 3, label: 'C cup' };
  if (/^(LARGE|BUSTY|BIG|FULL)$/.test(q)) return { minRank: 4, maxRank: 10, label: 'D+ cup' };

  // Range: B-D, 34B-34D, C to DD
  const rangeMatch = q.match(/^(\d{2})?\s*(AA|DDDD|DDD|DD|[A-J])\s*(?:-|TO)\s*(\d{2})?\s*(AA|DDDD|DDD|DD|[A-J])$/);
  if (rangeMatch) {
    const c1 = cupLetterToRank(rangeMatch[2]);
    const c2 = cupLetterToRank(rangeMatch[4]);
    if (c1 && c2) {
      const minRank = Math.min(c1.rank, c2.rank);
      const maxRank = Math.max(c1.rank, c2.rank);
      return { minRank, maxRank, band: rangeMatch[1] ? Number.parseInt(rangeMatch[1], 10) : null, label: `${c1.cup}–${c2.cup} cup` };
    }
  }

  // Bounds: >=D, D+, >C, <=C, <D
  const gteMatch = q.match(/^(?:>=|>)?\s*(\d{2})?\s*(AA|DDDD|DDD|DD|[A-J])\s*(\+|AND UP|OR LARGER|OR BIGGER)?$/);
  if (gteMatch) {
    const band = gteMatch[1] ? Number.parseInt(gteMatch[1], 10) : null;
    const cup = cupLetterToRank(gteMatch[2]);
    if (cup) {
      const isGreater = q.startsWith('>') || Boolean(gteMatch[3]);
      const isStrictGt = q.startsWith('>') && !q.startsWith('>=');
      const isLte = /^<=/.test(q);
      const isLt = /^</.test(q) && !isLte;
      if (isGreater) {
        const minRank = isStrictGt ? cup.rank + 1 : cup.rank;
        return { band, minRank, maxRank: 10, label: `${band || ''}${cup.cup}+` };
      }
      if (isLt || isLte) {
        const maxRank = isLt ? cup.rank - 1 : cup.rank;
        return { band, minRank: 0, maxRank, label: `${isLt ? '<' : '<='}${band || ''}${cup.cup}` };
      }
      return { band, minRank: cup.rank, maxRank: cup.rank, label: `${band || ''}${cup.cup}` };
    }
  }

  const ltMatch = q.match(/^(<=|<)\s*(\d{2})?\s*(AA|DDDD|DDD|DD|[A-J])$/);
  if (ltMatch) {
    const cup = cupLetterToRank(ltMatch[3]);
    const band = ltMatch[2] ? Number.parseInt(ltMatch[2], 10) : null;
    if (cup) {
      const maxRank = ltMatch[1] === '<' ? cup.rank - 1 : cup.rank;
      return { band, minRank: 0, maxRank: Math.max(0, maxRank), label: `${ltMatch[1]}${band || ''}${cup.cup}` };
    }
  }

  return null;
}

function imperialToCm(raw) {
  const m = String(raw || '').trim().match(/^(\d)\s*(?:'|FT|FEET)\s*(\d{1,2})?\s*(?:"|IN|INCHES)?$/i);
  if (!m) return null;
  const ft = Number.parseInt(m[1], 10);
  const inc = m[2] ? Number.parseInt(m[2], 10) : 0;
  if (ft < 4 || ft > 7 || inc < 0 || inc > 11) return null;
  return Math.round((ft * 12 + inc) * 2.54);
}

function parseHeightValue(token) {
  const t = String(token || '').trim();
  const imp = imperialToCm(t);
  if (imp !== null) return imp;
  const cmMatch = t.match(/^(\d{3})(?:\s*cm)?$/i);
  if (cmMatch) {
    const n = Number.parseInt(cmMatch[1], 10);
    if (n >= 130 && n <= 220) return n;
  }
  return null;
}

function parseHeightQuery(rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return null;

  if (/^(tall|tallest)$/.test(q)) return { min: 173, max: 220, label: '173+ cm (tall)' };
  if (/^(petite|short|tiny)$/.test(q)) return { min: 130, max: 160, label: '<= 160 cm (petite)' };
  if (/^(average|medium)$/.test(q)) return { min: 161, max: 172, label: '161–172 cm' };

  const rangeParts = q.split(/\s*(?:-|to)\s*/);
  if (rangeParts.length === 2) {
    const a = parseHeightValue(rangeParts[0]);
    const b = parseHeightValue(rangeParts[1]);
    if (a !== null && b !== null) {
      const min = Math.min(a, b);
      const max = Math.max(a, b);
      return { min, max, label: `${min}–${max} cm` };
    }
  }

  const cmpMatch = q.match(/^(>=|>|<=|<|over|above|under|below)?\s*(.+?)(\+)?$/i);
  if (cmpMatch) {
    const prefix = (cmpMatch[1] || '').toLowerCase();
    const hasPlus = Boolean(cmpMatch[3]);
    const val = parseHeightValue(cmpMatch[2].trim());
    if (val !== null) {
      if (prefix === '>' || prefix === 'over' || prefix === 'above') {
        return { min: val + 1, max: 220, label: `>${val} cm` };
      }
      if (prefix === '>=' || hasPlus) {
        return { min: val, max: 220, label: `${val}+ cm` };
      }
      if (prefix === '<' || prefix === 'under' || prefix === 'below') {
        return { min: 130, max: val - 1, label: `<${val} cm` };
      }
      if (prefix === '<=') {
        return { min: 130, max: val, label: `<=${val} cm` };
      }
      return { min: val - 2, max: val + 2, exact: val, label: `~${val} cm` };
    }
  }
  return null;
}

function parseWeightValue(token) {
  const t = String(token || '').trim().toLowerCase();
  const lbsMatch = t.match(/^(\d{2,3})\s*(?:lbs?|pounds?)$/);
  if (lbsMatch) {
    return Math.round(Number.parseInt(lbsMatch[1], 10) * 0.453592);
  }
  const kgMatch = t.match(/^(\d{2,3})(?:\s*kg)?$/);
  if (kgMatch) {
    const n = Number.parseInt(kgMatch[1], 10);
    if (n >= 35 && n <= 160) return n;
  }
  return null;
}

function parseWeightQuery(rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return null;

  const rangeParts = q.split(/\s*(?:-|to)\s*/);
  if (rangeParts.length === 2) {
    // Carry unit from second part if omitted on first (e.g. "110-125lbs")
    const unitSuffix = /lbs?$|pounds?$/.test(rangeParts[1]) && !/(?:lbs?|kg|pounds?)$/.test(rangeParts[0]) ? 'lbs' : '';
    const a = parseWeightValue(rangeParts[0] + unitSuffix);
    const b = parseWeightValue(rangeParts[1]);
    if (a !== null && b !== null) {
      const min = Math.min(a, b);
      const max = Math.max(a, b);
      return { min, max, label: `${min}–${max} kg` };
    }
  }

  const cmpMatch = q.match(/^(>=|>|<=|<|over|above|under|below)?\s*(.+?)(\+)?$/i);
  if (cmpMatch) {
    const prefix = (cmpMatch[1] || '').toLowerCase();
    const hasPlus = Boolean(cmpMatch[3]);
    const val = parseWeightValue(cmpMatch[2].trim());
    if (val !== null) {
      if (prefix === '>' || prefix === 'over' || prefix === 'above') return { min: val + 1, max: 160, label: `>${val} kg` };
      if (prefix === '>=' || hasPlus) return { min: val, max: 160, label: `${val}+ kg` };
      if (prefix === '<' || prefix === 'under' || prefix === 'below') return { min: 35, max: val - 1, label: `<${val} kg` };
      if (prefix === '<=') return { min: 35, max: val, label: `<=${val} kg` };
      return { min: val - 2, max: val + 2, exact: val, label: `~${val} kg` };
    }
  }
  return null;
}

function parseAgeQuery(rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return null;
  const rangeMatch = q.match(/^(\d{2})\s*(?:-|to)\s*(\d{2})$/);
  if (rangeMatch) {
    const min = Math.max(18, Math.min(99, Number.parseInt(rangeMatch[1], 10)));
    const max = Math.max(18, Math.min(99, Number.parseInt(rangeMatch[2], 10)));
    return { min: Math.min(min, max), max: Math.max(min, max), label: `ages ${Math.min(min, max)}–${Math.max(min, max)}` };
  }
  const boundMatch = q.match(/^(>=|>|<=|<|over|above|under|below)?\s*(\d{2})(\+)?$/);
  if (boundMatch) {
    const prefix = (boundMatch[1] || '').toLowerCase();
    const val = Number.parseInt(boundMatch[2], 10);
    if (val < 18 || val > 99) return null;
    if (prefix === '>' || prefix === 'over' || prefix === 'above') return { min: val + 1, max: 99, label: `ages ${val + 1}+` };
    if (prefix === '>=' || boundMatch[3]) return { min: val, max: 99, label: `ages ${val}+` };
    if (prefix === '<' || prefix === 'under' || prefix === 'below') return { min: 18, max: Math.max(18, val - 1), label: `ages under ${val}` };
    if (prefix === '<=') return { min: 18, max: val, label: `ages <= ${val}` };
    return { min: val, max: val, label: `age ${val}` };
  }
  return null;
}

function getCommandCatalog(labels, studio = null, vaultRoot = '') {
  const relPlural = labels.releasePlural || 'sets';
  const relSingular = labels.releaseSingular || 'set';
  const perfPlural = labels.performerPlural || 'models';
  const perfSingular = labels.performerSingular || 'model';

  return [
    // Attribute Discovery
    {
      name: 'bust',
      aliases: ['cup', 'bra'],
      syntax: '/bust <cup|band+cup>',
      example: '/bust D+',
      category: 'Attributes',
      requiresArg: true,
      description: `Find ${perfPlural} by cup/bust size (D, DD+, 34C, B-C) & recent ${relPlural}.`
    },
    {
      name: 'measurements',
      aliases: ['body'],
      syntax: '/measurements <pattern|filter>',
      example: '/measurements 34D-24-35',
      category: 'Attributes',
      requiresArg: true,
      description: `Filter ${perfPlural} by measurement specs or waist/hip bounds.`
    },
    {
      name: 'height',
      aliases: ['tall', 'petite'],
      syntax: '/height <cm|range|ft\'in>',
      example: '/height 165-172',
      category: 'Attributes',
      requiresArg: true,
      description: `Find ${perfPlural} by height in cm or ft/in (e.g. 170+, 5'6"-5'9").`
    },
    {
      name: 'weight',
      aliases: [],
      syntax: '/weight <kg|range|lbs>',
      example: '/weight 48-55',
      category: 'Attributes',
      requiresArg: true,
      description: `Filter ${perfPlural} by weight in kg or lbs (e.g. <52, 115lbs).`
    },
    {
      name: 'ethnicity',
      aliases: ['ethnic'],
      syntax: '/ethnicity <group>',
      example: '/ethnicity Latina',
      category: 'Attributes',
      requiresArg: true,
      description: `Find ${perfPlural} by ethnicity & preview their latest ${relPlural}.`
    },
    {
      name: 'age',
      aliases: [],
      syntax: '/age <age|min-max|min+>',
      example: '/age 20-25',
      category: 'Attributes',
      requiresArg: true,
      description: `Filter ${perfPlural} by age bracket (e.g. 18-22, 30+).`
    },
    {
      name: 'country',
      aliases: ['from', 'nationality'],
      syntax: '/country <country>',
      example: '/country Czech Republic',
      category: 'Attributes',
      requiresArg: true,
      description: `Find ${perfPlural} & ${relPlural} by nationality or country.`
    },
    {
      name: 'traits',
      aliases: ['filter'],
      syntax: '/traits <key:value ...>',
      example: '/traits bust:D+ height:165+ country:Czechia',
      category: 'Attributes',
      requiresArg: true,
      description: `Combine bust, height, weight, ethnicity, age & country filters.`
    },

    // Discovery & Relational
    {
      name: 'whois',
      aliases: ['who', 'who is', 'performer', 'bio', 'model'],
      syntax: `/whois <${perfSingular} name>`,
      example: '/who is Luxe La Fox',
      category: 'Discovery',
      requiresArg: true,
      description: `Full ${perfSingular} dossier: stats, measurements, bio & latest ${relPlural}.`
    },
    {
      name: 'collections',
      aliases: ['collection'],
      syntax: `/collections [of <${perfSingular}>]`,
      example: '/collections of Elena Vance',
      category: 'Discovery',
      requiresArg: false,
      description: `Explore vault collections, or tags/years/places for one ${perfSingular}.`
    },
    {
      name: 'releases',
      aliases: ['filmography', 'appearances'],
      syntax: `/releases <${perfSingular}|query>`,
      example: '/releases Elena Vance',
      category: 'Discovery',
      requiresArg: true,
      description: `List chronological ${relPlural} featuring a ${perfSingular} or keyword.`
    },
    {
      name: 'costars',
      aliases: ['workedwith'],
      syntax: `/costars <${perfSingular} name>`,
      example: '/costars Elena Vance',
      category: 'Discovery',
      requiresArg: true,
      description: `Find frequent co-stars appearing in multi-${perfSingular} ${relPlural}.`
    },
    {
      name: 'compare',
      aliases: ['vs'],
      syntax: `/compare <${capFirst(perfSingular)} A> & <${capFirst(perfSingular)} B>`,
      example: '/compare Aria & Elena',
      category: 'Discovery',
      requiresArg: true,
      description: `Side-by-side comparison of two ${perfPlural} and joint ${relPlural}.`
    },
    {
      name: 'search',
      aliases: ['find'],
      syntax: '/search <query> [--year YYYY] [--type photo|video]',
      example: '/search Prague --year 2025',
      category: 'Discovery',
      requiresArg: true,
      description: `Search ${relPlural} and ${perfPlural} with optional filters.`
    },
    {
      name: 'random',
      aliases: ['surprise'],
      syntax: `/random [photo|video|${perfSingular}]`,
      example: '/random photo',
      category: 'Discovery',
      requiresArg: false,
      description: `Pick a random ${relSingular} or ${perfSingular} spotlight from this vault.`
    },

    {
      name: 'top',
      aliases: ['best'],
      syntax: `/top [${relPlural}|${perfPlural}] [limit]`,
      example: `/top ${perfPlural}`,
      category: 'Discovery',
      requiresArg: false,
      description: `Show top-rated ${relPlural} or most prolific ${perfPlural}.`
    },
    {
      name: 'upcoming',
      aliases: ['soon'],
      syntax: '/upcoming [filter]',
      example: '/upcoming',
      category: 'Discovery',
      requiresArg: false,
      description: `Check upcoming scheduled ${relPlural} and teasers.`
    },
    {
      name: 'tags',
      aliases: ['tag'],
      syntax: '/tags [filter]',
      example: '/tags Outdoor',
      category: 'Discovery',
      requiresArg: false,
      description: `List populated tags and categories across the vault.`
    },
    {
      name: 'locations',
      aliases: ['places'],
      syntax: '/locations [region]',
      example: '/locations Prague',
      category: 'Discovery',
      requiresArg: false,
      description: `Summarize active filming locations and destinations.`
    },
    {
      name: 'years',
      aliases: ['year'],
      syntax: '/years [YYYY]',
      example: '/years 2025',
      category: 'Discovery',
      requiresArg: false,
      description: `Show archive counts by release year or inspect one year.`
    },
    {
      name: 'stats',
      aliases: ['status', 'overview'],
      syntax: '/stats',
      example: '/stats',
      category: 'Discovery',
      requiresArg: false,
      description: `Show total ${relPlural}, ${perfPlural}, tags, locations, and span.`
    },
    {
      name: 'gaps',
      aliases: ['missing'],
      syntax: '/gaps [year]',
      example: '/gaps',
      category: 'Discovery',
      requiresArg: false,
      description: `Read-only summary of unarchived or missing ${relSingular} numbers.`
    },

    // Navigation & Workspace
    {
      name: 'open',
      aliases: ['go', 'nav', 'view'],
      syntax: `/open <destination|${perfSingular} name>`,
      example: '/open Luxe La Fox',
      category: 'Navigation',
      requiresArg: true,
      description: `Open a ${perfSingular} page (e.g. /open Luxe La Fox) or view (home, ${relPlural}, photos, videos, ${perfPlural}, map, favorites).`
    },
    {
      name: 'theme',
      aliases: ['color'],
      syntax: '/theme [name|dark|light|system|cycle|list]',
      example: '/theme fluent dark',
      category: 'Navigation',
      requiresArg: false,
      description: `Switch gallery & drawer color theme immediately.`
    },
    {
      name: 'mode',
      aliases: ['engine'],
      syntax: '/mode [gemini|offline|ollama|toggle]',
      example: '/mode offline',
      category: 'Navigation',
      requiresArg: false,
      description: `Switch between Gemini AI, Offline Catalog, and Local Ollama modes.`
    },
    {
      name: 'speak',
      aliases: ['read', 'tts'],
      syntax: '/speak [text]',
      example: '/speak',
      category: 'Voice',
      requiresArg: false,
      description: 'Read the latest assistant reply (or custom text) aloud via Local Qwen3-TTS.'
    },
    {
      name: 'mute',
      aliases: ['stop', 'shush'],
      syntax: '/mute',
      example: '/mute',
      category: 'Voice',
      requiresArg: false,
      description: 'Stop active voice playback immediately.'
    },
    {
      name: 'voice',
      aliases: ['speaker'],
      syntax: '/voice <speaker name>',
      example: '/voice Vivian',
      category: 'Voice',
      requiresArg: true,
      description: 'Switch the active Local Qwen3-TTS speaker voice.'
    },
    {
      name: 'clear',
      aliases: ['reset'],
      syntax: '/clear',
      example: '/clear',
      category: 'Navigation',
      requiresArg: false,
      description: `Clear conversation history for this studio vault.`
    },
    {
      name: 'help',
      aliases: ['commands', '?'],
      syntax: '/help [command]',
      example: '/help bust',
      category: 'Navigation',
      requiresArg: false,
      description: `Show available slash commands and natural phrase examples.`
    },
    ...getExtendedCommandCatalog(labels, studio, vaultRoot)
  ];
}

function buildDestinationRoutes(labels) {
  const relBase = String(labels.releaseRoute || '#/sets/').replace(/^#\//, '').replace(/\/$/, '') || 'sets';
  const perfBase = String(labels.performerRoute || '#/models/').replace(/^#\//, '').replace(/\/$/, '') || 'models';
  return {
    home: '#/',
    dashboard: '#/',
    featured: '#/featured',
    top: '#/featured',
    favorites: '#/favorites',
    favs: '#/favorites',
    saved: '#/favorites',
    collections: '#/collections',
    hub: '#/collections',
    map: '#/map',
    world: '#/map',
    'world map': '#/map',
    destinations: '#/destinations',
    regions: '#/destinations',
    nationalities: '#/nationalities',
    countries: '#/nationalities',
    age: '#/age',
    ages: '#/age',
    lesbian: '#/lesbian',
    paired: '#/lesbian',
    duo: '#/lesbian',
    photos: `#/${relBase}?type=photo`,
    'photo sets': `#/${relBase}?type=photo`,
    photosets: `#/${relBase}?type=photo`,
    videos: `#/${relBase}?type=video`,
    '4k videos': `#/${relBase}?type=video`,
    releases: `#/${relBase}`,
    sets: `#/${relBase}`,
    scenes: `#/${relBase}`,
    movies: `#/${relBase}`,
    catalog: `#/${relBase}`,
    performers: `#/${perfBase}`,
    models: `#/${perfBase}`,
    roommates: `#/${perfBase}`,
    pets: `#/${perfBase}`,
    search: '#/search'
  };
}

function sanitizeCustomAliases(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  const seen = new Set();
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rawAlias = sanitizeText(item.alias || item.from || '', 48).replace(/\s+/g, ' ').trim();
    const rawTarget = sanitizeText(item.target || item.to || '', 120).replace(/\s+/g, ' ').trim();
    if (!rawAlias || !rawTarget) continue;
    const normalizedAlias = rawAlias.startsWith('/') ? rawAlias : `/${rawAlias}`;
    const key = normalizedAlias.toLowerCase();
    if (seen.has(key) || normalizedAlias.length < 2) continue;
    seen.add(key);
    out.push({ alias: normalizedAlias, target: rawTarget });
    if (out.length >= 40) break;
  }
  return out;
}

function expandCustomAliases(rawMessage, customAliases) {
  const text = String(rawMessage || '').trim();
  if (!text) return text;
  const list = sanitizeCustomAliases(customAliases);
  if (list.length === 0) return text;

  // Longest alias first so "/who is" matches before "/who"
  list.sort((a, b) => b.alias.length - a.alias.length);
  const lower = text.toLowerCase();
  for (const entry of list) {
    const aliasLower = entry.alias.toLowerCase();
    if (lower === aliasLower) {
      return entry.target;
    }
    if (lower.startsWith(`${aliasLower} `)) {
      const rest = text.slice(entry.alias.length).trim();
      return rest ? `${entry.target} ${rest}` : entry.target;
    }
  }
  return text;
}

function parseSlashCommand(rawMessage, commandCatalog, customAliases) {
  const expanded = expandCustomAliases(rawMessage, customAliases);
  const text = String(expanded || '').trim();
  if (!text.startsWith('/')) return null;

  // Check multi-word built-in aliases first (e.g. "/who is Luxe La Fox" -> /whois)
  const lowerText = text.toLowerCase();
  const multiWordAliases = [];
  for (const def of commandCatalog) {
    for (const alias of (def.aliases || [])) {
      if (String(alias).includes(' ')) {
        multiWordAliases.push({ alias: String(alias).toLowerCase(), def });
      }
    }
  }
  multiWordAliases.sort((a, b) => b.alias.length - a.alias.length);
  for (const entry of multiWordAliases) {
    const prefix = `/${entry.alias}`;
    if (lowerText === prefix || lowerText.startsWith(`${prefix} `)) {
      const rest = text.slice(prefix.length).trim();
      return { command: entry.def.name, args: rest, raw: text, source: 'slash' };
    }
  }

  const match = text.match(/^\/([a-z0-9_-]+|\?)(?:\s+([\s\S]*))?$/i);
  if (!match) return null;

  const rawCmd = match[1].toLowerCase();
  const rest = String(match[2] || '').trim();
  const def = commandCatalog.find(c => c.name === rawCmd || (c.aliases || []).includes(rawCmd));
  if (!def) {
    return { unknown: rawCmd, raw: text, args: rest };
  }
  return { command: def.name, args: rest, raw: text, source: 'slash' };
}

function parseNaturalLanguageAlias(rawMessage) {
  const text = String(rawMessage || '').trim();
  if (!text || text.startsWith('/')) return null;
  if (text.length > 140 || /[?;].*[?]/.test(text)) return null;

  // 1. Help / commands list
  if (/^(?:what\s+commands|show\s+commands|list\s+commands|command\s+help|help\s+commands)\b/i.test(text)) {
    return { command: 'help', args: '', source: 'alias' };
  }

  // 2. Whois / performer bio
  const whoisMatch = text.match(/^(?:who\s+is|tell\s+me\s+about|profile\s+(?:of|for)|bio\s+(?:of|for)|dossier\s+(?:of|for))\s+([A-Za-z0-9][\w\s.'-]{1,60})\??$/i);
  if (whoisMatch) {
    const target = whoisMatch[1].trim();
    if (!/^(?:the|most|featured|popular|top|best)\b/i.test(target)) {
      return { command: 'whois', args: target, source: 'alias' };
    }
  }

  // 3. Collections of <Performer>
  const colPerfMatch = text.match(/^(?:what\s+)?collections?\s+(?:of|for|with|featuring)\s+([A-Za-z0-9][\w\s.'-]{1,60})\??$/i);
  if (colPerfMatch) {
    return { command: 'collections', args: `of ${colPerfMatch[1].trim()}`, source: 'alias' };
  }

  // 4. Costars
  const costarMatch = text.match(/^(?:who\s+worked\s+with|co-?stars?\s+(?:of|for|with)|paired\s+with)\s+([A-Za-z0-9][\w\s.'-]{1,60})\??$/i);
  if (costarMatch) {
    return { command: 'costars', args: costarMatch[1].trim(), source: 'alias' };
  }

  // 5. Compare A & B
  const cmpMatch = text.match(/^compare\s+([A-Za-z0-9][\w\s.'-]{1,40}?)\s+(?:&|and|vs\.?|versus)\s+([A-Za-z0-9][\w\s.'-]{1,40})\??$/i);
  if (cmpMatch) {
    return { command: 'compare', args: `${cmpMatch[1].trim()} & ${cmpMatch[2].trim()}`, source: 'alias' };
  }

  // 6. Theme switching
  const themeMatch = text.match(/^(?:switch|change|set)\s+(?:gallery\s+|ui\s+|site\s+)?theme\s+(?:to\s+)?([a-z0-9\s-]{2,30})$/i)
    || text.match(/^(?:use|enable)\s+(fluent\s+dark|fluent\s+light|fluent\s+system|dark|light|nexora|gold|ruby|cyber|emerald|sapphire)\s+theme$/i);
  if (themeMatch) {
    return { command: 'theme', args: themeMatch[1].trim(), source: 'alias' };
  }

  // 7. Engine mode switching
  const modeMatch = text.match(/^(?:switch|change|use|set)\s+(?:assistant\s+|chat\s+)?(?:mode\s+)?(?:to\s+)?(offline(?:\s+catalog)?|gemini(?:\s+ai)?)(?:\s+mode)?$/i);
  if (modeMatch) {
    return { command: 'mode', args: modeMatch[1].toLowerCase().includes('offline') ? 'offline' : 'gemini', source: 'alias' };
  }

  // 8. UI navigation ("open world map", "go to performers", "open photo sets", "open Luxe La Fox")
  const navMatch = text.match(/^(?:open|go\s+to|navigate\s+to|take\s+me\s+to)\s+(?:the\s+)?([a-z0-9\s.'-]{2,60})$/i);
  if (navMatch) {
    return { command: 'open', args: navMatch[1].trim(), source: 'alias' };
  }

  // 9. Random / surprise me
  const randMatch = text.match(/^(?:surprise\s+me(?:\s+with\s+(?:a|an))?|random\s+pick|pick\s+(?:a\s+)?random)(?:\s+(photo|video|set|movie|scene|performer|model|roommate|pet))?[!.]?$/i);
  if (randMatch) {
    return { command: 'random', args: (randMatch[1] || '').trim(), source: 'alias' };
  }

  // 10. Catalog gaps
  const gapMatch = text.match(/^(?:show|find|list|check)\s+(?:archive\s+|catalog\s+|missing\s+)?gaps(?:\s+(?:in|from)\s+(\d{4}))?$/i);
  if (gapMatch) {
    return { command: 'gaps', args: gapMatch[1] || '', source: 'alias' };
  }

  // 11. Bust / cup queries ("bust size D", "models with DD+ bust", "34D cup performers", "performers with cup size C")
  const bustMatch = text.match(/^(?:show\s+|find\s+|list\s+)?(?:models?|performers?|roommates?|pets?)?\s*(?:with\s+)?(?:bust(?:\s+size)?|cup(?:\s+size)?|bra(?:\s+size)?)\s*(?:is|=|:|of)?\s*([a-z0-9+\-><=\s]{1,16})$/i)
    || text.match(/^([0-9]{2}\s*(?:AA|DDDD|DDD|DD|[A-J])|(?:AA|DDDD|DDD|DD|[A-J])\+?)\s*(?:cup|bust)\s*(?:models?|performers?|roommates?|pets?)?$/i);
  if (bustMatch) {
    const val = bustMatch[1].trim().replace(/\s*(models?|performers?|roommates?|pets?)$/i, '').trim();
    if (parseBustQuery(val)) {
      return { command: 'bust', args: val, source: 'alias' };
    }
  }

  // 12. Ethnicity queries ("latina performers", "models with asian ethnicity")
  const ethMatch = text.match(/^(?:show\s+|find\s+|list\s+)?(?:models?|performers?|roommates?|pets?)?\s*(?:with\s+)?ethnicity\s*(?:is|=|:|of)?\s*([a-z\s-]{3,30})$/i)
    || text.match(/^(latina|asian|caucasian|ebony|european|mixed|indian|middle eastern)\s+(?:models?|performers?|roommates?|pets?)$/i);
  if (ethMatch) {
    return { command: 'ethnicity', args: ethMatch[1].trim(), source: 'alias' };
  }

  // 13. Height / Weight queries
  const heightMatch = text.match(/^(?:show\s+|find\s+|list\s+)?(?:models?|performers?|roommates?|pets?)?\s*(?:with\s+)?height\s*([a-z0-9'"><=\s+-]{2,20})$/i)
    || text.match(/^(tall|petite)\s+(?:models?|performers?|roommates?|pets?)$/i);
  if (heightMatch) {
    return { command: 'height', args: heightMatch[1].trim(), source: 'alias' };
  }

  const weightMatch = text.match(/^(?:show\s+|find\s+|list\s+)?(?:models?|performers?|roommates?|pets?)?\s*(?:with\s+)?weight\s*([a-z0-9><=\s+-]{2,20})$/i);
  if (weightMatch) {
    return { command: 'weight', args: weightMatch[1].trim(), source: 'alias' };
  }



  return null;
}

function parseTraitsArgs(rawArgs) {
  const filters = {};
  const text = String(rawArgs || '').trim();
  if (!text) return filters;

  const pairs = text.match(/([a-z_]+)\s*[:=]\s*("[^"]+"|'[^']+'|[^\s]+)/gi) || [];
  for (const pair of pairs) {
    const idx = pair.search(/[:=]/);
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim().toLowerCase();
    const val = pair.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!val) continue;
    if (['bust', 'cup', 'bra'].includes(key)) filters.bust = val;
    else if (['measurements', 'body'].includes(key)) filters.measurements = val;
    else if (key === 'height') filters.height = val;
    else if (key === 'weight') filters.weight = val;
    else if (['ethnicity', 'ethnic'].includes(key)) filters.ethnicity = val;
    else if (key === 'age') filters.age = val;
    else if (['country', 'nationality', 'from'].includes(key)) filters.country = val;
  }
  return filters;
}

function createCommandRunner(ctx) {
  const {
    studio,
    vaultRoot,
    labels,
    withReadOnlyDb,
    resolveTables,
    pickCol,
    findJoinTable,
    findTagJoinTable,
    buildReleaseCard,
    buildPerformerCard,
    buildCollectionCard,
    executeTool,
    dedupeCards,
    sanitizeCardHref,
    sanitizeImageUrl,
    formatDurationCompact,
    extractYear,
    clampInt,
    loadUnifiedCatalogPerformers,
    loadUnifiedCatalogSetsAll
  } = ctx;

  const catalog = getCommandCatalog(labels, studio, vaultRoot);
  const destRoutes = buildDestinationRoutes(labels);
  const extended = createExtendedCommandHandlers({ studio, vaultRoot, labels });

  function loadAllPerformersForAttributeFilter() {
    return withReadOnlyDb((db, tables, cols) => {
      const { releaseTable, performerTable } = resolveTables(tables);
      if (!performerTable) return { supported: false, performers: [] };
      const pc = cols(performerTable);
      const rc = releaseTable ? cols(releaseTable) : new Set();

      const nameCol = pickCol(pc, ['name', 'title']);
      if (!nameCol) return { supported: false, performers: [] };
      const slugExpr = pc.has('slug') ? 'p."slug"' : 'p."id"';
      const countryExpr = pc.has('country') ? 'p."country"' : "''";
      const measExpr = pc.has('measurements') ? 'p."measurements"' : "''";
      const heightExpr = pc.has('height') ? 'p."height"' : 'NULL';
      const weightExpr = pc.has('weight') ? 'p."weight"' : 'NULL';
      const ethExpr = pc.has('ethnicity') ? 'p."ethnicity"' : "''";
      const birthExpr = pc.has('birthdate') ? 'p."birthdate"' : "''";
      const deathExpr = pc.has('deathdate') ? 'p."deathdate"' : "''";
      const avatarExpr = pickCol(pc, ['avatar_url', 'photo_url', 'image_url'])
        ? `p."${pickCol(pc, ['avatar_url', 'photo_url', 'image_url'])}"`
        : "''";
      const ratingExpr = pickCol(pc, ['itc_rating', 'rating'])
        ? `p."${pickCol(pc, ['itc_rating', 'rating'])}"`
        : '0';

      const fkPerf = pickCol(rc, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
      const joinTbl = releaseTable ? findJoinTable(tables, releaseTable, performerTable, cols) : null;
      let countExpr = '0';
      if (joinTbl) {
        countExpr = `(SELECT COUNT(DISTINCT jm."${joinTbl.fkRel}") FROM "${joinTbl.table}" jm WHERE jm."${joinTbl.fkPerf}" = p."id")`;
      } else if (releaseTable && fkPerf) {
        countExpr = `(SELECT COUNT(*) FROM "${releaseTable}" r WHERE r."${fkPerf}" = p."id")`;
      }

      const sql = `
        SELECT
          p."id" AS id,
          p."${nameCol}" AS name,
          ${slugExpr} AS slug,
          ${countryExpr} AS country,
          ${measExpr} AS measurements,
          ${heightExpr} AS height,
          ${weightExpr} AS weight,
          ${ethExpr} AS ethnicity,
          ${birthExpr} AS birthdate,
          ${deathExpr} AS deathdate,
          ${avatarExpr} AS avatarUrl,
          ${ratingExpr} AS rating,
          ${countExpr} AS releaseCount
        FROM "${performerTable}" p
      `;

      const rows = db.prepare(sql).all().map(p => ({
        id: p.id,
        name: sanitizeText(p.name, 80),
        slug: String(p.slug || p.id || ''),
        country: sanitizeText(p.country, 50),
        measurements: sanitizeText(p.measurements, 32),
        parsedMeas: parseMeasurementString(p.measurements),
        height: p.height != null && Number(p.height) > 0 ? Number(p.height) : null,
        weight: p.weight != null && Number(p.weight) > 0 ? Number(p.weight) : null,
        ethnicity: sanitizeText(p.ethnicity, 40),
        birthdate: sanitizeText(p.birthdate, 20),
        deathdate: sanitizeText(p.deathdate, 20),
        age: computeAgeYears(p.birthdate, p.deathdate),
        avatarUrl: sanitizeImageUrl(p.avatarUrl),
        rating: Number(p.rating || 0) > 0 ? Number(p.rating).toFixed(1) : '',
        ratingNum: Number(p.rating || 0),
        releaseCount: Number(p.releaseCount || 0)
      }));

      return {
        supported: true,
        columns: {
          measurements: pc.has('measurements'),
          height: pc.has('height'),
          weight: pc.has('weight'),
          ethnicity: pc.has('ethnicity'),
          birthdate: pc.has('birthdate'),
          country: pc.has('country')
        },
        performers: rows
      };
    }) || { supported: false, columns: {}, performers: [] };
  }

  function fetchRecentReleasesForPerformers(performerIds, limit = 4) {
    if (!Array.isArray(performerIds) || performerIds.length === 0) return [];
    const safeIds = performerIds.slice(0, 12);
    return withReadOnlyDb((db, tables, cols) => {
      const { releaseTable, performerTable } = resolveTables(tables);
      if (!releaseTable) return [];
      const rc = cols(releaseTable);
      const pc = performerTable ? cols(performerTable) : new Set();

      const fkPerf = pickCol(rc, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
      const joinTbl = performerTable ? findJoinTable(tables, releaseTable, performerTable, cols) : null;
      const perfNameCol = pickCol(pc, ['name', 'title']);
      const titleCol = pickCol(rc, ['title', 'name']) || 'id';
      const slugExpr = rc.has('slug') ? 'r."slug"' : 'r."id"';
      const dateExpr = rc.has('release_date') ? 'r."release_date"' : "''";
      const locExpr = rc.has('shoot_location') ? 'r."shoot_location"' : "''";
      const coverCol = pickCol(rc, ['cover_image', 'cover_url', 'thumbnail']);
      const durCol = pickCol(rc, ['video_duration', 'duration']);
      const photoCol = pickCol(rc, ['photo_count', 'image_count', 'pics_count']);
      const ratingExpr = rc.has('rating') ? 'r."rating"' : '0';
      const typeExpr = rc.has('type') ? 'r."type"' : "''";
      const placeholders = safeIds.map(() => '?').join(',');

      let sql = '';
      if (joinTbl) {
        sql = `
          SELECT DISTINCT
            r."id" AS id,
            r."${titleCol}" AS title,
            ${slugExpr} AS slug,
            ${dateExpr} AS releaseDate,
            ${locExpr} AS shootLocation,
            ${coverCol ? `r."${coverCol}"` : "''"} AS coverImage,
            ${durCol ? `r."${durCol}"` : '0'} AS videoDuration,
            ${photoCol ? `r."${photoCol}"` : '0'} AS photoCount,
            ${typeExpr} AS releaseType,
            ${ratingExpr} AS rating,
            ${perfNameCol ? `p."${perfNameCol}"` : "''"} AS performer
          FROM "${releaseTable}" r
          INNER JOIN "${joinTbl.table}" jm ON jm."${joinTbl.fkRel}" = r."id"
          ${perfNameCol ? `LEFT JOIN "${performerTable}" p ON p."id" = jm."${joinTbl.fkPerf}"` : ''}
          WHERE jm."${joinTbl.fkPerf}" IN (${placeholders})
          ORDER BY ${rc.has('release_date') ? 'r."release_date" DESC,' : ''} r."id" DESC
          LIMIT ?
        `;
      } else if (fkPerf) {
        sql = `
          SELECT
            r."id" AS id,
            r."${titleCol}" AS title,
            ${slugExpr} AS slug,
            ${dateExpr} AS releaseDate,
            ${locExpr} AS shootLocation,
            ${coverCol ? `r."${coverCol}"` : "''"} AS coverImage,
            ${durCol ? `r."${durCol}"` : '0'} AS videoDuration,
            ${photoCol ? `r."${photoCol}"` : '0'} AS photoCount,
            ${typeExpr} AS releaseType,
            ${ratingExpr} AS rating,
            ${perfNameCol ? `p."${perfNameCol}"` : "''"} AS performer
          FROM "${releaseTable}" r
          ${perfNameCol ? `LEFT JOIN "${performerTable}" p ON p."id" = r."${fkPerf}"` : ''}
          WHERE r."${fkPerf}" IN (${placeholders})
          ORDER BY ${rc.has('release_date') ? 'r."release_date" DESC,' : ''} r."id" DESC
          LIMIT ?
        `;
      }

      if (!sql) return [];
      return db.prepare(sql).all(...safeIds, limit).map(r => ({
        id: r.id,
        title: sanitizeText(r.title, 100),
        slug: String(r.slug || r.id || ''),
        type: String(r.releaseType || '').toLowerCase(),
        photoCount: Number(r.photoCount || 0),
        performer: sanitizeText(r.performer, 80),
        releaseDate: sanitizeText(r.releaseDate, 20),
        year: extractYear(r.releaseDate),
        location: sanitizeText(r.shootLocation, 60),
        duration: formatDurationCompact(r.videoDuration),
        rating: Number(r.rating || 0) > 0 ? Number(r.rating).toFixed(1) : '',
        coverImage: sanitizeImageUrl(r.coverImage)
      }));
    }) || [];
  }

  async function loadAllPerformersForAttributeFilterWithFallback() {
    const local = loadAllPerformersForAttributeFilter();
    if (local.performers && local.performers.length > 0) return local;
    if (typeof loadUnifiedCatalogPerformers !== 'function') return local;
    const unified = await loadUnifiedCatalogPerformers();
    if (!Array.isArray(unified) || unified.length === 0) return local;

    const performers = unified.map(p => {
      const hNum = Number.parseFloat(String(p.height || ''));
      const wNum = Number.parseFloat(String(p.weight || ''));
      return {
        id: p.id || p.slug,
        name: p.name,
        slug: p.slug,
        country: p.country || '',
        measurements: p.measurements || '',
        parsedMeas: parseMeasurementString(p.measurements),
        height: Number.isFinite(hNum) && hNum > 0 ? hNum : null,
        weight: Number.isFinite(wNum) && wNum > 0 ? wNum : null,
        ethnicity: p.ethnicity || '',
        birthdate: p.birthdate || '',
        deathdate: p.deathdate || '',
        age: computeAgeYears(p.birthdate, p.deathdate),
        avatarUrl: p.avatarUrl || '',
        rating: p.rating || '',
        ratingNum: Number(p.rating || 0),
        releaseCount: Number(p.releaseCount || 0),
        recentReleases: Array.isArray(p.recentReleases) ? p.recentReleases : [],
        isUnifiedFallback: true
      };
    });
    return {
      supported: true,
      isUnifiedFallback: true,
      columns: {
        measurements: performers.some(p => p.measurements),
        height: performers.some(p => p.height !== null),
        weight: performers.some(p => p.weight !== null),
        ethnicity: performers.some(p => p.ethnicity),
        birthdate: performers.some(p => p.birthdate),
        country: performers.some(p => p.country)
      },
      performers
    };
  }

  async function runAttributeSearch(filters = {}) {
    const { performers, isUnifiedFallback } = await loadAllPerformersForAttributeFilterWithFallback();
    const describedParts = [];

    const bustSpec = filters.bust ? parseBustQuery(filters.bust) : null;
    if (filters.bust && !bustSpec) {
      return {
        data: { error: `Unrecognized bust/cup filter "${sanitizeText(filters.bust, 40)}". Try D, DD+, 34C, or B-C.` },
        cards: [],
        reply: `Could not parse bust size **"${sanitizeText(filters.bust, 40)}"**. Try examples like \`/bust D\`, \`/bust DD+\`, \`/bust 34C\`, or \`/bust B-C\`.`
      };
    }
    if (bustSpec) describedParts.push(`bust ${bustSpec.label}`);

    const heightSpec = filters.height ? parseHeightQuery(filters.height) : null;
    if (filters.height && !heightSpec) {
      return {
        data: { error: `Unrecognized height "${sanitizeText(filters.height, 40)}".` },
        cards: [],
        reply: `Could not parse height **"${sanitizeText(filters.height, 40)}"**. Try \`/height 165-172\`, \`/height 175+\`, \`/height <160\`, or \`/height 5'7"+\`.`
      };
    }
    if (heightSpec) describedParts.push(`height ${heightSpec.label}`);

    const weightSpec = filters.weight ? parseWeightQuery(filters.weight) : null;
    if (filters.weight && !weightSpec) {
      return {
        data: { error: `Unrecognized weight "${sanitizeText(filters.weight, 40)}".` },
        cards: [],
        reply: `Could not parse weight **"${sanitizeText(filters.weight, 40)}"**. Try \`/weight 48-55\`, \`/weight <52\`, or \`/weight 115lbs\`.`
      };
    }
    if (weightSpec) describedParts.push(`weight ${weightSpec.label}`);

    const ageSpec = filters.age ? parseAgeQuery(filters.age) : null;
    if (filters.age && !ageSpec) {
      return {
        data: { error: `Unrecognized age "${sanitizeText(filters.age, 40)}".` },
        cards: [],
        reply: `Could not parse age **"${sanitizeText(filters.age, 40)}"**. Try \`/age 20-25\`, \`/age 30+\`, or \`/age 22\`.`
      };
    }
    if (ageSpec) describedParts.push(ageSpec.label);

    const ethFilter = sanitizeText(filters.ethnicity || '', 40).toLowerCase();
    if (ethFilter) describedParts.push(`ethnicity "${sanitizeText(filters.ethnicity, 40)}"`);

    const countryFilter = sanitizeText(filters.country || '', 40).toLowerCase();
    if (countryFilter) describedParts.push(`country "${sanitizeText(filters.country, 40)}"`);

    const measRaw = sanitizeText(filters.measurements || '', 40);
    let measBounds = null;
    if (measRaw) {
      const wMatch = measRaw.match(/^waist\s*(<=|<|>=|>|=)\s*(\d{2})$/i);
      const hMatch = measRaw.match(/^hips?\s*(<=|<|>=|>|=)\s*(\d{2})$/i);
      if (wMatch) {
        measBounds = { field: 'waist', op: wMatch[1], val: Number.parseInt(wMatch[2], 10) };
      } else if (hMatch) {
        measBounds = { field: 'hip', op: hMatch[1], val: Number.parseInt(hMatch[2], 10) };
      }
      describedParts.push(`measurements "${measRaw}"`);
    }

    const matches = performers.filter(p => {
      if (bustSpec) {
        const pm = p.parsedMeas;
        if (!pm || pm.cupRank === null) return false;
        if (bustSpec.band && pm.band !== bustSpec.band) return false;
        if (pm.cupRank < bustSpec.minRank || pm.cupRank > bustSpec.maxRank) return false;
      }
      if (measRaw) {
        if (measBounds) {
          const v = p.parsedMeas ? p.parsedMeas[measBounds.field] : null;
          if (v === null) return false;
          if (measBounds.op === '<=' && !(v <= measBounds.val)) return false;
          if (measBounds.op === '<' && !(v < measBounds.val)) return false;
          if (measBounds.op === '>=' && !(v >= measBounds.val)) return false;
          if (measBounds.op === '>' && !(v > measBounds.val)) return false;
          if (measBounds.op === '=' && v !== measBounds.val) return false;
        } else if (!p.measurements.toLowerCase().includes(measRaw.toLowerCase())) {
          return false;
        }
      }
      if (heightSpec) {
        if (p.height === null || p.height < heightSpec.min || p.height > heightSpec.max) return false;
      }
      if (weightSpec) {
        if (p.weight === null || p.weight < weightSpec.min || p.weight > weightSpec.max) return false;
      }
      if (ageSpec) {
        if (p.age === null || p.age < ageSpec.min || p.age > ageSpec.max) return false;
      }
      if (ethFilter && !p.ethnicity.toLowerCase().includes(ethFilter)) {
        return false;
      }
      if (countryFilter && !p.country.toLowerCase().includes(countryFilter)) {
        return false;
      }
      return true;
    });

    matches.sort((a, b) => (b.ratingNum - a.ratingNum) || (b.releaseCount - a.releaseCount) || a.name.localeCompare(b.name));

    const limit = clampInt(filters.limit, 1, 10, 6);
    const topMatches = matches.slice(0, limit);
    let recentReleases = isUnifiedFallback ? [] : fetchRecentReleasesForPerformers(topMatches.map(m => m.id), 3);
    if (recentReleases.length === 0) {
      const seenRel = new Set();
      for (const p of topMatches) {
        if (!Array.isArray(p.recentReleases)) continue;
        for (const r of p.recentReleases) {
          if (!r || !r.slug || seenRel.has(r.slug)) continue;
          seenRel.add(r.slug);
          recentReleases.push(r);
          if (recentReleases.length >= 3) break;
        }
        if (recentReleases.length >= 3) break;
      }
    }

    const perfCards = topMatches.slice(0, 3).map(buildPerformerCard);
    const relCards = recentReleases.slice(0, Math.max(2, 6 - perfCards.length)).map(buildReleaseCard);
    const cards = dedupeCards([...perfCards, ...relCards]);

    const descStr = describedParts.join(', ');
    if (matches.length === 0) {
      return {
        data: { count: 0, filter: descStr, performers: [], releases: [] },
        cards: [],
        reply: `No ${labels.performerPlural} in **${studio.name}** matched ${descStr || 'that filter'}. Notice that some ${labels.performerPlural} may not have physical stats synced yet.`
      };
    }

    const lines = [`Found **${matches.length}** ${matches.length === 1 ? labels.performerSingular : labels.performerPlural} matching **${descStr}** on **${studio.name}**:`];
    for (const p of topMatches) {
      const specs = [
        p.measurements || '',
        p.height ? `${p.height} cm` : '',
        p.weight ? `${p.weight} kg` : '',
        p.ethnicity || '',
        p.age ? `Age ${p.age}` : '',
        p.country || '',
        p.releaseCount ? `${p.releaseCount} ${p.releaseCount === 1 ? labels.releaseSingular : labels.releasePlural}` : ''
      ].filter(Boolean);
      lines.push(`- **${p.name}**${specs.length ? ` — ${specs.join(' · ')}` : ''}`);
    }
    if (recentReleases.length > 0) {
      lines.push(`Also attached **${recentReleases.length}** recent ${recentReleases.length === 1 ? labels.releaseSingular : labels.releasePlural} below.`);
    }

    return {
      data: {
        count: matches.length,
        filter: descStr,
        performers: topMatches.map(({ parsedMeas: _pm, ratingNum: _rn, ...rest }) => rest),
        releases: recentReleases
      },
      cards,
      reply: lines.join('\n')
    };
  }

  async function runPerformerCollections(performerQuery) {
    const query = sanitizeText(performerQuery, 80);
    if (!query) return null;

    const info = withReadOnlyDb((db, tables, cols) => {
      const { releaseTable, performerTable } = resolveTables(tables);
      if (!performerTable || !releaseTable) return null;
      const pc = cols(performerTable);
      const rc = cols(releaseTable);
      const nameCol = pickCol(pc, ['name', 'title']);
      if (!nameCol) return null;
      const slugCol = pc.has('slug') ? 'slug' : 'id';
      const like = `%${query}%`;

      const performer = db.prepare(`
        SELECT * FROM "${performerTable}"
        WHERE LOWER(COALESCE("${slugCol}", '')) = LOWER(?)
           OR LOWER(COALESCE("${nameCol}", '')) = LOWER(?)
           OR LOWER(COALESCE("${nameCol}", '')) LIKE LOWER(?)
        LIMIT 1
      `).get(query, query, like);

      if (!performer) return { found: false, query };

      const fkPerf = pickCol(rc, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
      const joinTbl = findJoinTable(tables, releaseTable, performerTable, cols);
      const titleCol = pickCol(rc, ['title', 'name']) || 'id';
      const tagJoin = findTagJoinTable(tables, cols);

      let releases = [];
      if (joinTbl) {
        releases = db.prepare(`
          SELECT DISTINCT r.* FROM "${releaseTable}" r
          INNER JOIN "${joinTbl.table}" jm ON jm."${joinTbl.fkRel}" = r."id"
          WHERE jm."${joinTbl.fkPerf}" = ?
          ORDER BY ${rc.has('release_date') ? 'r."release_date" DESC,' : ''} r."id" DESC
        `).all(performer.id);
      } else if (fkPerf) {
        releases = db.prepare(`
          SELECT * FROM "${releaseTable}" r
          WHERE r."${fkPerf}" = ?
          ORDER BY ${rc.has('release_date') ? 'r."release_date" DESC,' : ''} r."id" DESC
        `).all(performer.id);
      }

      const relIds = releases.map(r => r.id);
      const tagsMap = new Map();
      if (tagJoin && relIds.length > 0) {
        const ph = relIds.map(() => '?').join(',');
        const tagRows = db.prepare(`
          SELECT t.name, COUNT(*) AS count
          FROM "${tagJoin.table}" tj
          INNER JOIN "tags" t ON t."id" = tj."tag_id"
          WHERE tj."${tagJoin.fkRel}" IN (${ph})
          GROUP BY t."id"
          ORDER BY count DESC, t."name" ASC
        `).all(...relIds);
        for (const tr of tagRows) {
          tagsMap.set(sanitizeText(tr.name, 50), Number(tr.count || 0));
        }
      }

      const yearsMap = new Map();
      const locMap = new Map();
      let photoCount = 0;
      let videoCount = 0;
      let multiCount = 0;

      for (const r of releases) {
        const yr = extractYear(r.release_date);
        if (yr) yearsMap.set(yr, (yearsMap.get(yr) || 0) + 1);
        const loc = sanitizeText(r.shoot_location || '', 60);
        if (loc) locMap.set(loc, (locMap.get(loc) || 0) + 1);
        if (String(r.type || '').toLowerCase() === 'photo') photoCount++;
        else videoCount++;
      }

      if (joinTbl && relIds.length > 0) {
        const ph = relIds.map(() => '?').join(',');
        const multiRow = db.prepare(`
          SELECT COUNT(*) AS c FROM (
            SELECT "${joinTbl.fkRel}" FROM "${joinTbl.table}"
            WHERE "${joinTbl.fkRel}" IN (${ph})
            GROUP BY "${joinTbl.fkRel}" HAVING COUNT(DISTINCT "${joinTbl.fkPerf}") > 1
          )
        `).get(...relIds);
        multiCount = Number(multiRow?.c || 0);
      }

      return {
        found: true,
        performerName: sanitizeText(performer[nameCol], 80),
        performerSlug: String(performer[slugCol] || performer.id || ''),
        releaseCount: releases.length,
        photoCount,
        videoCount,
        multiCount,
        tags: Array.from(tagsMap.entries()).slice(0, 8).map(([name, count]) => ({ name, count })),
        years: Array.from(yearsMap.entries()).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6).map(([year, count]) => ({ year, count })),
        locations: Array.from(locMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => ({ name, count })),
        sampleReleases: releases.slice(0, 4).map(r => ({
          id: r.id,
          title: sanitizeText(r[titleCol], 100),
          slug: String(r.slug || r.id || ''),
          performer: sanitizeText(performer[nameCol], 80),
          year: extractYear(r.release_date),
          location: sanitizeText(r.shoot_location || '', 60),
          duration: formatDurationCompact(r.video_duration || r.duration),
          photoCount: Number(r.photo_count || r.image_count || 0),
          type: String(r.type || '').toLowerCase(),
          rating: Number(r.user_rating || r.rating || 0) > 0 ? Number(r.user_rating || r.rating).toFixed(1) : '',
          coverImage: sanitizeImageUrl(r.cover_image || r.cover_url || r.thumbnail)
        }))
      };
    });

    let resolvedInfo = info;
    if ((!resolvedInfo || !resolvedInfo.found) && typeof loadUnifiedCatalogSetsAll === 'function') {
      const [allSets, allPerfs] = await Promise.all([
        loadUnifiedCatalogSetsAll(),
        typeof loadUnifiedCatalogPerformers === 'function' ? loadUnifiedCatalogPerformers() : Promise.resolve([])
      ]);
      const qLow = query.toLowerCase();
      const qSlug = qLow.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const perf = allPerfs.find(p => p.slug.toLowerCase() === qLow || p.slug.toLowerCase() === qSlug || p.name.toLowerCase() === qLow)
        || allPerfs.find(p => p.name.toLowerCase().includes(qLow));
      if (perf) {
        const pSlugLow = perf.slug.toLowerCase();
        const pNameLow = perf.name.toLowerCase();
        const matchingSets = allSets.filter(s =>
          (Array.isArray(s.models) && s.models.some(m => m.slug.toLowerCase() === pSlugLow || m.name.toLowerCase() === pNameLow))
          || s.performer.toLowerCase().includes(pNameLow)
        );
        const yearsMap = new Map();
        const locMap = new Map();
        let photoCount = 0;
        let videoCount = 0;
        let multiCount = 0;
        for (const s of matchingSets) {
          if (s.year) yearsMap.set(s.year, (yearsMap.get(s.year) || 0) + 1);
          if (s.location) locMap.set(s.location, (locMap.get(s.location) || 0) + 1);
          if (s.type === 'photo' || s.photoCount > 0) photoCount++;
          if (s.type === 'video' || s.videoDuration > 0) videoCount++;
          if (s.isLesbian || (Array.isArray(s.models) && s.models.length > 1)) multiCount++;
        }
        const derivedTags = [
          { name: 'Photo Sets', count: photoCount },
          { name: 'Video Releases', count: videoCount },
          { name: 'Duo / Paired', count: multiCount }
        ].filter(t => t.count > 0);
        resolvedInfo = {
          found: true,
          performerName: perf.name,
          performerSlug: perf.slug,
          releaseCount: matchingSets.length || perf.releaseCount,
          photoCount,
          videoCount,
          multiCount,
          tags: derivedTags,
          years: Array.from(yearsMap.entries()).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6).map(([year, count]) => ({ year, count })),
          locations: Array.from(locMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => ({ name, count })),
          sampleReleases: matchingSets.slice(0, 4)
        };
      }
    }

    if (!resolvedInfo || !resolvedInfo.found) {
      return {
        data: { found: false, query },
        cards: [],
        reply: `No ${labels.performerSingular} matched **"${query}"** in **${studio.name}**.`
      };
    }

    const lines = [
      `**${resolvedInfo.performerName}** — Collections & Categories across **${resolvedInfo.releaseCount}** ${resolvedInfo.releaseCount === 1 ? labels.releaseSingular : labels.releasePlural}:`
    ];
    lines.push(`- **Format Split:** ${resolvedInfo.photoCount} photo · ${resolvedInfo.videoCount} video${resolvedInfo.multiCount > 0 ? ` · ${resolvedInfo.multiCount} duo/multi-${labels.performerSingular}` : ''}`);
    if (resolvedInfo.tags.length) lines.push(`- **Tags:** ${resolvedInfo.tags.map(t => `${t.name} (${t.count})`).join(', ')}`);
    if (resolvedInfo.years.length) lines.push(`- **Years:** ${resolvedInfo.years.map(y => `${y.year} (${y.count})`).join(', ')}`);
    if (resolvedInfo.locations.length) lines.push(`- **Locations:** ${resolvedInfo.locations.map(l => `${l.name} (${l.count})`).join(', ')}`);

    const relBaseRoute = labels.releaseRoute.replace(/\/$/, '');
    const cards = [
      ...resolvedInfo.tags.slice(0, 3).map(t => {
        const href = t.name === 'Photo Sets' ? `${relBaseRoute}?type=photo`
          : t.name === 'Video Releases' ? `${relBaseRoute}?type=video`
          : `${relBaseRoute}?tag=${encodeURIComponent(t.name)}`;
        return buildCollectionCard(t.name, `${resolvedInfo.performerName} · Tag`, t.count, href);
      }),
      ...resolvedInfo.sampleReleases.slice(0, 3).map(buildReleaseCard)
    ];

    return { data: resolvedInfo, cards: dedupeCards(cards), reply: lines.join('\n') };
  }

  async function runCostarsQuery(performerQuery) {
    const query = sanitizeText(performerQuery, 80);
    if (!query) {
      return { data: { error: 'Missing performer name' }, cards: [], reply: `Specify a ${labels.performerSingular}, e.g. \`/costars Elena Vance\`.` };
    }

    const res = withReadOnlyDb((db, tables, cols) => {
      const { releaseTable, performerTable } = resolveTables(tables);
      if (!performerTable || !releaseTable) return null;
      const pc = cols(performerTable);
      const nameCol = pickCol(pc, ['name', 'title']);
      const slugCol = pc.has('slug') ? 'slug' : 'id';
      const joinTbl = findJoinTable(tables, releaseTable, performerTable, cols);

      const like = `%${query}%`;
      const performer = db.prepare(`
        SELECT * FROM "${performerTable}"
        WHERE LOWER(COALESCE("${slugCol}", '')) = LOWER(?)
           OR LOWER(COALESCE("${nameCol}", '')) = LOWER(?)
           OR LOWER(COALESCE("${nameCol}", '')) LIKE LOWER(?)
        LIMIT 1
      `).get(query, query, like);

      if (!performer) return { found: false, query };
      if (!joinTbl) return { found: true, performerName: sanitizeText(performer[nameCol], 80), costars: [] };

      const avatarCol = pickCol(pc, ['avatar_url', 'photo_url', 'image_url']);
      const ratingCol = pickCol(pc, ['itc_rating', 'rating']);

      const costars = db.prepare(`
        SELECT
          p2."id" AS id,
          p2."${nameCol}" AS name,
          ${pc.has('slug') ? 'p2."slug"' : 'p2."id"'} AS slug,
          ${pc.has('country') ? 'p2."country"' : "''"} AS country,
          ${pc.has('measurements') ? 'p2."measurements"' : "''"} AS measurements,
          ${avatarCol ? `p2."${avatarCol}"` : "''"} AS avatarUrl,
          ${ratingCol ? `p2."${ratingCol}"` : '0'} AS rating,
          COUNT(DISTINCT jm2."${joinTbl.fkRel}") AS sharedCount
        FROM "${joinTbl.table}" jm1
        INNER JOIN "${joinTbl.table}" jm2 ON jm2."${joinTbl.fkRel}" = jm1."${joinTbl.fkRel}" AND jm2."${joinTbl.fkPerf}" != jm1."${joinTbl.fkPerf}"
        INNER JOIN "${performerTable}" p2 ON p2."id" = jm2."${joinTbl.fkPerf}"
        WHERE jm1."${joinTbl.fkPerf}" = ?
        GROUP BY p2."id"
        ORDER BY sharedCount DESC, p2."${nameCol}" ASC
        LIMIT 8
      `).all(performer.id).map(r => ({
        id: r.id,
        name: sanitizeText(r.name, 80),
        slug: String(r.slug || r.id || ''),
        country: sanitizeText(r.country, 40),
        measurements: sanitizeText(r.measurements, 30),
        avatarUrl: sanitizeImageUrl(r.avatarUrl),
        rating: Number(r.rating || 0) > 0 ? Number(r.rating).toFixed(1) : '',
        releaseCount: Number(r.sharedCount || 0)
      }));

      return {
        found: true,
        performerName: sanitizeText(performer[nameCol], 80),
        costars
      };
    });

    let resolvedRes = res;
    if ((!resolvedRes || !resolvedRes.found) && typeof loadUnifiedCatalogSetsAll === 'function') {
      const [allSets, allPerfs] = await Promise.all([
        loadUnifiedCatalogSetsAll(),
        typeof loadUnifiedCatalogPerformers === 'function' ? loadUnifiedCatalogPerformers() : Promise.resolve([])
      ]);
      const qLow = query.toLowerCase();
      const qSlug = qLow.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const perf = allPerfs.find(p => p.slug.toLowerCase() === qLow || p.slug.toLowerCase() === qSlug || p.name.toLowerCase() === qLow)
        || allPerfs.find(p => p.name.toLowerCase().includes(qLow));
      if (perf) {
        const pSlugLow = perf.slug.toLowerCase();
        const pNameLow = perf.name.toLowerCase();
        const perfBySlug = new Map(allPerfs.map(p => [p.slug.toLowerCase(), p]));
        const coMap = new Map();
        for (const s of allSets) {
          if (!Array.isArray(s.models) || s.models.length < 2) continue;
          const hasTarget = s.models.some(m => m.slug.toLowerCase() === pSlugLow || m.name.toLowerCase() === pNameLow);
          if (!hasTarget) continue;
          for (const m of s.models) {
            const mSlug = m.slug.toLowerCase();
            if (mSlug === pSlugLow || m.name.toLowerCase() === pNameLow) continue;
            const prev = coMap.get(mSlug) || {
              id: mSlug,
              name: m.name,
              slug: m.slug,
              country: perfBySlug.get(mSlug)?.country || '',
              measurements: perfBySlug.get(mSlug)?.measurements || '',
              avatarUrl: perfBySlug.get(mSlug)?.avatarUrl || s.coverImage || '',
              rating: perfBySlug.get(mSlug)?.rating || '',
              releaseCount: 0
            };
            prev.releaseCount += 1;
            coMap.set(mSlug, prev);
          }
        }
        const costars = Array.from(coMap.values())
          .sort((a, b) => b.releaseCount - a.releaseCount || a.name.localeCompare(b.name))
          .slice(0, 8);
        resolvedRes = { found: true, performerName: perf.name, costars };
      }
    }

    if (!resolvedRes || !resolvedRes.found) {
      return { data: { found: false, query }, cards: [], reply: `No ${labels.performerSingular} matched **"${query}"**.` };
    }
    if (resolvedRes.costars.length === 0) {
      return {
        data: resolvedRes,
        cards: [],
        reply: `**${resolvedRes.performerName}** has no recorded duo or multi-${labels.performerSingular} collaborations in **${studio.name}**.`
      };
    }

    const lines = [`Frequent co-stars for **${resolvedRes.performerName}** in **${studio.name}**:`];
    for (const c of resolvedRes.costars) {
      lines.push(`- **${c.name}**${c.country ? ` (${c.country})` : ''} — **${c.releaseCount}** shared ${c.releaseCount === 1 ? labels.releaseSingular : labels.releasePlural}`);
    }
    return {
      data: resolvedRes,
      cards: dedupeCards(resolvedRes.costars.slice(0, 6).map(buildPerformerCard)),
      reply: lines.join('\n')
    };
  }

  async function runCompareQuery(rawArgs) {
    const parts = String(rawArgs || '').split(/\s*(?:&|vs\.?|versus|\band\b|\|)\s*/i).map(s => s.trim()).filter(Boolean);
    if (parts.length < 2) {
      return {
        data: { error: 'Need two performer names' },
        cards: [],
        reply: `Specify two ${labels.performerPlural} to compare, e.g. \`/compare Aria & Elena\`.`
      };
    }

    const { performers, isUnifiedFallback } = await loadAllPerformersForAttributeFilterWithFallback();
    const findBest = (q) => {
      const low = q.toLowerCase();
      return performers.find(p => p.slug.toLowerCase() === low || p.name.toLowerCase() === low)
        || performers.find(p => p.name.toLowerCase().includes(low));
    };

    const a = findBest(parts[0]);
    const b = findBest(parts[1]);
    if (!a || !b) {
      const missing = [!a ? parts[0] : '', !b ? parts[1] : ''].filter(Boolean).join(' & ');
      return { data: { found: false }, cards: [], reply: `Could not locate **${sanitizeText(missing, 60)}** in **${studio.name}**.` };
    }

    let sharedCount = isUnifiedFallback ? 0 : (withReadOnlyDb((db, tables, cols) => {
      const { releaseTable, performerTable } = resolveTables(tables);
      const joinTbl = (releaseTable && performerTable) ? findJoinTable(tables, releaseTable, performerTable, cols) : null;
      if (!joinTbl) return 0;
      const row = db.prepare(`
        SELECT COUNT(DISTINCT jm1."${joinTbl.fkRel}") AS c
        FROM "${joinTbl.table}" jm1
        INNER JOIN "${joinTbl.table}" jm2 ON jm2."${joinTbl.fkRel}" = jm1."${joinTbl.fkRel}"
        WHERE jm1."${joinTbl.fkPerf}" = ? AND jm2."${joinTbl.fkPerf}" = ?
      `).get(a.id, b.id);
      return Number(row?.c || 0);
    }) || 0);
    if (sharedCount === 0 && typeof loadUnifiedCatalogSetsAll === 'function') {
      const allSets = await loadUnifiedCatalogSetsAll();
      const aSlug = a.slug.toLowerCase();
      const bSlug = b.slug.toLowerCase();
      sharedCount = allSets.filter(s =>
        Array.isArray(s.models)
        && s.models.some(m => m.slug.toLowerCase() === aSlug)
        && s.models.some(m => m.slug.toLowerCase() === bSlug)
      ).length;
    }

    const lines = [
      `**${a.name}** vs **${b.name}** (${studio.name}):`,
      `- **${capFirst(labels.releasePlural)}:** ${a.releaseCount} vs ${b.releaseCount}${sharedCount > 0 ? ` (**${sharedCount}** together)` : ''}`,
      `- **Rating:** ${a.rating ? `★ ${a.rating}` : 'N/A'} vs ${b.rating ? `★ ${b.rating}` : 'N/A'}`,
      `- **Country:** ${a.country || 'N/A'} vs ${b.country || 'N/A'}`,
      `- **Measurements:** ${a.measurements || 'N/A'} vs ${b.measurements || 'N/A'}`,
      `- **Height / Weight:** ${a.height ? `${a.height} cm` : 'N/A'}${a.weight ? ` / ${a.weight} kg` : ''} vs ${b.height ? `${b.height} cm` : 'N/A'}${b.weight ? ` / ${b.weight} kg` : ''}`,
      `- **Ethnicity / Age:** ${a.ethnicity || 'N/A'}${a.age ? ` (${a.age})` : ''} vs ${b.ethnicity || 'N/A'}${b.age ? ` (${b.age})` : ''}`
    ];

    return {
      data: { a, b, sharedCount },
      cards: dedupeCards([buildPerformerCard(a), buildPerformerCard(b)]),
      reply: lines.join('\n')
    };
  }

  async function runRandomPick(rawKind) {
    const kind = String(rawKind || '').trim().toLowerCase();
    const wantPerformer = ['performer', 'model', 'roommate', 'pet', labels.performerSingular, labels.performerPlural].includes(kind);

    if (wantPerformer) {
      const { performers } = await loadAllPerformersForAttributeFilterWithFallback();
      if (!performers.length) {
        return { data: { count: 0 }, cards: [], reply: `No ${labels.performerPlural} found in **${studio.name}**.` };
      }
      const pick = performers[Math.floor(Math.random() * performers.length)];
      const extra = [pick.country, pick.measurements, pick.height ? `${pick.height} cm` : '', `${pick.releaseCount} ${labels.releasePlural}`].filter(Boolean).join(' · ');
      return {
        data: { performer: pick },
        cards: dedupeCards([buildPerformerCard(pick)]),
        reply: `Random ${labels.performerSingular} spotlight: **${pick.name}**${extra ? ` — ${extra}` : ''}.`
      };
    }

    const typeFilter = (kind === 'photo' || kind === 'photos') ? 'photo' : (kind === 'video' || kind === 'videos' ? 'video' : '');
    const row = withReadOnlyDb((db, tables, cols) => {
      const { releaseTable, performerTable } = resolveTables(tables);
      if (!releaseTable) return null;
      const rc = cols(releaseTable);
      const pc = performerTable ? cols(performerTable) : new Set();
      const fkPerf = pickCol(rc, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
      const perfNameCol = pickCol(pc, ['name', 'title']);
      const titleCol = pickCol(rc, ['title', 'name']) || 'id';
      const coverCol = pickCol(rc, ['cover_image', 'cover_url', 'thumbnail']);
      const durCol = pickCol(rc, ['video_duration', 'duration']);
      const photoCol = pickCol(rc, ['photo_count', 'image_count', 'pics_count']);

      const where = [];
      const params = [];
      if (typeFilter && rc.has('type')) {
        where.push('LOWER(r."type") = ?');
        params.push(typeFilter);
      }

      const r = db.prepare(`
        SELECT r."id" AS id, r."${titleCol}" AS title,
          ${rc.has('slug') ? 'r."slug"' : 'r."id"'} AS slug,
          ${rc.has('release_date') ? 'r."release_date"' : "''"} AS releaseDate,
          ${rc.has('shoot_location') ? 'r."shoot_location"' : "''"} AS shootLocation,
          ${coverCol ? `r."${coverCol}"` : "''"} AS coverImage,
          ${durCol ? `r."${durCol}"` : '0'} AS videoDuration,
          ${photoCol ? `r."${photoCol}"` : '0'} AS photoCount,
          ${rc.has('type') ? 'r."type"' : "''"} AS releaseType,
          ${rc.has('rating') ? 'r."rating"' : '0'} AS rating,
          ${(performerTable && fkPerf && perfNameCol) ? `p."${perfNameCol}"` : "''"} AS performer
        FROM "${releaseTable}" r
        ${(performerTable && fkPerf && perfNameCol) ? `LEFT JOIN "${performerTable}" p ON p."id" = r."${fkPerf}"` : ''}
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY RANDOM()
        LIMIT 1
      `).get(...params);

      if (!r) return null;
      return {
        id: r.id,
        title: sanitizeText(r.title, 110),
        slug: String(r.slug || r.id || ''),
        type: String(r.releaseType || '').toLowerCase(),
        photoCount: Number(r.photoCount || 0),
        performer: sanitizeText(r.performer, 80),
        releaseDate: sanitizeText(r.releaseDate, 20),
        year: extractYear(r.releaseDate),
        location: sanitizeText(r.shootLocation, 60),
        duration: formatDurationCompact(r.videoDuration),
        rating: Number(r.rating || 0) > 0 ? Number(r.rating).toFixed(1) : '',
        coverImage: sanitizeImageUrl(r.coverImage)
      };
    });

    let chosen = row;
    if (!chosen && typeof loadUnifiedCatalogSetsAll === 'function') {
      const allSets = await loadUnifiedCatalogSetsAll();
      const pool = typeFilter === 'photo'
        ? allSets.filter(s => s.type === 'photo' || s.photoCount > 0)
        : typeFilter === 'video'
          ? allSets.filter(s => s.type === 'video' || s.videoDuration > 0)
          : allSets;
      if (pool.length > 0) {
        chosen = pool[Math.floor(Math.random() * pool.length)];
      }
    }

    if (!chosen) {
      return { data: { found: false }, cards: [], reply: `No ${typeFilter ? `${typeFilter} ` : ''}${labels.releasePlural} found in **${studio.name}**.` };
    }
    const meta = [chosen.performer, chosen.year, chosen.location, chosen.rating ? `★ ${chosen.rating}` : ''].filter(Boolean).join(' · ');
    return {
      data: { release: chosen },
      cards: dedupeCards([buildReleaseCard(chosen)]),
      reply: `Random ${typeFilter || labels.releaseSingular}: **${chosen.title}**${meta ? ` — ${meta}` : ''}.`
    };
  }



  async function runGapsCommand(yearArg) {
    const targetYear = /^\d{4}$/.test(String(yearArg || '').trim()) ? String(yearArg).trim() : '';
    const summary = withReadOnlyDb((db, tables, cols) => {
      const { releaseTable } = resolveTables(tables);
      if (!releaseTable) return null;
      const rc = cols(releaseTable);
      const titleCol = pickCol(rc, ['title', 'name']) || 'id';

      const where = [];
      const params = [];
      if (rc.has('folder_path')) {
        where.push(`(r."folder_path" IS NULL OR TRIM(r."folder_path") = '')`);
      }
      if (targetYear && rc.has('release_date')) {
        where.push(`substr(r."release_date", 1, 4) = ?`);
        params.push(targetYear);
      }

      const catalogOnlyCount = rc.has('folder_path')
        ? (db.prepare(`SELECT COUNT(*) AS c FROM "${releaseTable}" r ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`).get(...params)?.c || 0)
        : 0;

      let missingNumbers = [];
      if (rc.has('set_number')) {
        const nums = db.prepare(`SELECT DISTINCT set_number FROM "${releaseTable}" WHERE set_number IS NOT NULL AND set_number > 0 ORDER BY set_number ASC`).all().map(r => Number(r.set_number)).filter(Number.isFinite);
        if (nums.length > 1) {
          const set = new Set(nums);
          const maxNum = nums[nums.length - 1];
          const minNum = Math.max(1, maxNum - 120);
          for (let n = maxNum; n >= minNum && missingNumbers.length < 10; n--) {
            if (!set.has(n)) missingNumbers.push(n);
          }
        }
      }

      const unarchivedSample = rc.has('folder_path')
        ? db.prepare(`
            SELECT r."id" AS id, r."${titleCol}" AS title,
              ${rc.has('slug') ? 'r."slug"' : 'r."id"'} AS slug,
              ${rc.has('release_date') ? 'r."release_date"' : "''"} AS releaseDate,
              ${rc.has('cover_image') ? 'r."cover_image"' : "''"} AS coverImage
            FROM "${releaseTable}" r
            ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
            ORDER BY ${rc.has('release_date') ? 'r."release_date" DESC,' : ''} r."id" DESC
            LIMIT 4
          `).all(...params).map(r => ({
            id: r.id,
            title: sanitizeText(r.title, 100),
            slug: String(r.slug || r.id || ''),
            year: extractYear(r.releaseDate),
            coverImage: sanitizeImageUrl(r.coverImage)
          }))
        : [];

      return { catalogOnlyCount, missingNumbers, unarchivedSample };
    });

    // Optional cached official missing catalog count
    let cachedMissingCount = 0;
    const missingCachePath = path.join(vaultRoot, 'data', 'missing_cache.json');
    if (fs.existsSync(missingCachePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(missingCachePath, 'utf8'));
        const arr = Array.isArray(parsed) ? parsed : (parsed.missing || parsed.sets || parsed.releases || []);
        if (Array.isArray(arr)) cachedMissingCount = arr.length;
      } catch (_) {}
    }

    let missingNumbers = summary ? summary.missingNumbers.slice() : [];
    let unarchivedSample = summary ? summary.unarchivedSample.slice() : [];
    if ((cachedMissingCount === 0 || unarchivedSample.length === 0) && typeof loadUnifiedCatalogSetsAll === 'function') {
      const allSets = await loadUnifiedCatalogSetsAll();
      const missingPool = allSets.filter(s => s.isMissing && (!targetYear || s.year === targetYear));
      if (missingPool.length > 0) {
        cachedMissingCount = missingPool.length;
        if (missingNumbers.length === 0) {
          missingNumbers = missingPool
            .map(s => Number.parseInt(s.setNumber, 10))
            .filter(Number.isFinite)
            .sort((a, b) => b - a)
            .slice(0, 10);
        }
        if (unarchivedSample.length === 0) {
          unarchivedSample = missingPool.slice(0, 4);
        }
      }
    }

    if (!summary && cachedMissingCount === 0) {
      return { data: {}, cards: [], reply: `Archive table unavailable for **${studio.name}**.` };
    }

    const catalogOnlyCount = summary ? summary.catalogOnlyCount : 0;
    const lines = [`**${studio.name}** — Archive Gap Analysis${targetYear ? ` (${targetYear})` : ''}:`];
    lines.push(`- **Metadata-only entries (no local folder):** ${catalogOnlyCount}`);
    if (missingNumbers.length > 0) {
      lines.push(`- **Recent missing # sequence slots:** ${missingNumbers.map(n => `#${n}`).join(', ')}`);
    } else {
      lines.push(`- **Recent # sequence gaps:** None detected in recent window`);
    }
    if (cachedMissingCount > 0) {
      lines.push(`- **Cached missing catalog entries:** ${cachedMissingCount}`);
    }

    return {
      data: { catalogOnlyCount, missingNumbers, unarchivedSample, cachedMissingCount },
      cards: dedupeCards(unarchivedSample.map(buildReleaseCard)),
      reply: lines.join('\n')
    };
  }

  function resolvePerformerForOpen(rawQuery) {
    const cleaned = sanitizeText(rawQuery, 80)
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/\s+(?:page|profile|dossier)$/i, '')
      .trim();
    if (!cleaned) return null;

    const slugCandidate = cleaned
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    return withReadOnlyDb((db, tables, cols) => {
      const { releaseTable, performerTable } = resolveTables(tables);
      if (!performerTable) return null;
      const pc = cols(performerTable);
      const rc = releaseTable ? cols(releaseTable) : new Set();

      const nameCol = pickCol(pc, ['name', 'title']);
      if (!nameCol) return null;
      const slugCol = pc.has('slug') ? 'slug' : 'id';
      const countryExpr = pc.has('country') ? 'p."country"' : "''";
      const measExpr = pc.has('measurements') ? 'p."measurements"' : "''";
      const avatarCol = pickCol(pc, ['avatar_url', 'photo_url', 'image_url']);
      const avatarExpr = avatarCol ? `p."${avatarCol}"` : "''";
      const ratingCol = pickCol(pc, ['itc_rating', 'rating']);
      const ratingExpr = ratingCol ? `p."${ratingCol}"` : '0';

      const fkPerf = pickCol(rc, ['model_id', 'performer_id', 'roommate_id', 'pet_id']);
      const joinTbl = releaseTable ? findJoinTable(tables, releaseTable, performerTable, cols) : null;
      let countExpr = '0';
      if (joinTbl) {
        countExpr = `(SELECT COUNT(DISTINCT jm."${joinTbl.fkRel}") FROM "${joinTbl.table}" jm WHERE jm."${joinTbl.fkPerf}" = p."id")`;
      } else if (releaseTable && fkPerf) {
        countExpr = `(SELECT COUNT(*) FROM "${releaseTable}" r WHERE r."${fkPerf}" = p."id")`;
      }

      const hasAliases = pc.has('aliases');
      const prefixLike = `${cleaned}%`;
      const containsLike = `%${cleaned}%`;

      const sql = `
        SELECT
          p."id" AS id,
          p."${nameCol}" AS name,
          p."${slugCol}" AS slug,
          ${countryExpr} AS country,
          ${measExpr} AS measurements,
          ${avatarExpr} AS avatarUrl,
          ${ratingExpr} AS rating,
          ${countExpr} AS releaseCount,
          CASE
            WHEN LOWER(COALESCE(p."${slugCol}", '')) = LOWER(?)
              OR LOWER(COALESCE(p."${slugCol}", '')) = LOWER(?)
              OR LOWER(COALESCE(p."${nameCol}", '')) = LOWER(?) THEN 0
            WHEN LOWER(COALESCE(p."${nameCol}", '')) LIKE LOWER(?) THEN 1
            WHEN LOWER(COALESCE(p."${nameCol}", '')) LIKE LOWER(?) THEN 2
            ${hasAliases ? 'WHEN LOWER(COALESCE(p."aliases", \'\')) LIKE LOWER(?) THEN 3' : ''}
            ELSE 4
          END AS matchRank
        FROM "${performerTable}" p
        WHERE LOWER(COALESCE(p."${slugCol}", '')) = LOWER(?)
           OR LOWER(COALESCE(p."${slugCol}", '')) = LOWER(?)
           OR LOWER(COALESCE(p."${nameCol}", '')) = LOWER(?)
           OR LOWER(COALESCE(p."${nameCol}", '')) LIKE LOWER(?)
           ${hasAliases ? 'OR LOWER(COALESCE(p."aliases", \'\')) LIKE LOWER(?)' : ''}
        ORDER BY matchRank ASC, releaseCount DESC, p."${nameCol}" ASC
        LIMIT 1
      `;

      const params = hasAliases
        ? [
            cleaned, slugCandidate, cleaned, prefixLike, containsLike, containsLike,
            cleaned, slugCandidate, cleaned, containsLike, containsLike
          ]
        : [
            cleaned, slugCandidate, cleaned, prefixLike, containsLike,
            cleaned, slugCandidate, cleaned, containsLike
          ];

      const row = db.prepare(sql).get(...params);
      if (!row) return null;

      return {
        id: row.id,
        name: sanitizeText(row.name, 80),
        slug: String(row.slug || row.id || '').trim(),
        country: sanitizeText(row.country, 50),
        measurements: sanitizeText(row.measurements, 32),
        avatarUrl: sanitizeImageUrl(row.avatarUrl),
        rating: Number(row.rating || 0) > 0 ? Number(row.rating).toFixed(1) : '',
        releaseCount: Number(row.releaseCount || 0)
      };
    });
  }

  async function resolvePerformerForOpenWithFallback(rawQuery) {
    const localMatch = resolvePerformerForOpen(rawQuery);
    if (localMatch && localMatch.slug) return localMatch;
    if (typeof loadUnifiedCatalogPerformers !== 'function') return null;

    const cleaned = sanitizeText(rawQuery, 80)
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/\s+(?:page|profile|dossier)$/i, '')
      .trim();
    if (!cleaned) return null;
    const lower = cleaned.toLowerCase();
    const slugCandidate = lower.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    const unified = await loadUnifiedCatalogPerformers();
    if (!Array.isArray(unified) || unified.length === 0) return null;

    let best = null;
    let bestRank = 99;
    for (const p of unified) {
      const nameL = String(p.name || '').toLowerCase();
      const slugL = String(p.slug || '').toLowerCase();
      const aliasL = String(p.aliases || '').toLowerCase();
      let rank = 99;
      if (slugL === lower || slugL === slugCandidate || nameL === lower) rank = 0;
      else if (nameL.startsWith(lower)) rank = 1;
      else if (nameL.includes(lower)) rank = 2;
      else if (aliasL && aliasL.includes(lower)) rank = 3;
      if (rank < bestRank || (rank === bestRank && best && (p.releaseCount || 0) > (best.releaseCount || 0))) {
        best = p;
        bestRank = rank;
      }
    }
    return bestRank < 99 ? best : null;
  }

  const MAP_PIN_CATALOG = [
    { id: 'colombia', regionId: 36, name: 'Colombia', match: ['colombia', 'medellin'] },
    { id: 'costa-rica', regionId: 27, name: 'Costa Rica', match: ['costa rica', 'dominical', 'malpais', 'quepos', 'tamarindo', 'herradura'] },
    { id: 'puerto-vallarta', regionId: 29, name: 'Puerto Vallarta, Mexico', match: ['puerto vallarta', 'zihuatanejo'] },
    { id: 'mayan-riviera', regionId: 26, name: 'Mayan Riviera, Mexico', match: ['mayan riviera', 'tulum', 'cozumel'] },
    { id: 'jamaica', regionId: 34, name: 'Jamaica', match: ['jamaica', 'montego bay', 'trelawny'] },
    { id: 'caribbean', regionId: 2, name: 'Caribbean', match: ['caribbean', 'st martin', 'sint maarten', 'saint martin', 'turks & caicos', 'st. martin', 'virgin islands', 'bahamas', 'puerto rico'] },
    { id: 'miami', regionId: 10, name: 'Miami, Florida', match: ['miami', 'florida'] },
    { id: 'los-angeles', regionId: 1, name: 'Los Angeles', match: ['los angeles', 'malibu'] },
    { id: 'palm-springs', regionId: 31, name: 'Palm Springs, California', match: ['palm springs', 'la quinta', 'rancho mirage'] },
    { id: 'las-vegas', regionId: 15, name: 'Las Vegas', match: ['las vegas'] },
    { id: 'calgary', regionId: 4, name: 'Calgary, Canada', match: ['calgary', 'banff', 'edmonton'] },
    { id: 'vancouver', regionId: 30, name: 'Vancouver, Canada', match: ['vancouver', 'nanaimo', 'kelowna', 'ucluelet'] },
    { id: 'montreal', regionId: 8, name: 'Montreal, Canada', match: ['montreal'] },
    { id: 'faroe-islands', regionId: 33, name: 'Faroe Islands', match: ['faroe', 'faroe islands'] },
    { id: 'france', regionId: 35, name: 'France', match: ['france', 'provence'] },
    { id: 'spain', regionId: 32, name: 'Spain', match: ['spain', 'barcelona', 'catalonia'] },
    { id: 'czech-republic', regionId: 3, name: 'Czech Republic', match: ['czech', 'czech republic', 'prague', 'brno', 'luka nad jihlavou'] },
    { id: 'hungary', regionId: 5, name: 'Hungary', match: ['hungary', 'budapest'] },
    { id: 'italy', regionId: 16, name: 'Italy', match: ['italy', 'tuscany', 'umbria', 'amalfi', 'cortona', 'orvieto', 'san giovanni', 'venturina', 'positano', 'puglia', 'lecce'] },
    { id: 'croatia', regionId: 37, name: 'Croatia', match: ['croatia', 'dubrovnik'] },
    { id: 'greece', regionId: 24, name: 'Greece', match: ['greece', 'mykonos', 'santorini', 'zakynthos'] },
    { id: 'french-polynesia', regionId: 14, name: 'French Polynesia', match: ['french polynesia', 'rangiroa', 'tahiti'] },
    { id: 'palau', regionId: 25, name: 'Palau', match: ['palau'] },
    { id: 'new-zealand', regionId: 22, name: 'New Zealand', match: ['new zealand', 'queenstown', 'auckland', 'wanaka', 'russell', 'whangarei'] }
  ];

  function resolveMapPin(rawQuery) {
    const lower = String(rawQuery || '').trim().toLowerCase();
    if (!lower) return null;
    const slug = lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (/^\d+$/.test(lower)) {
      const rId = Number(lower);
      const byRegion = MAP_PIN_CATALOG.find(p => p.regionId === rId);
      if (byRegion) return byRegion;
    }
    return (
      MAP_PIN_CATALOG.find(p => p.id === lower || p.id === slug || p.name.toLowerCase() === lower) ||
      MAP_PIN_CATALOG.find(p => p.match.some(m => m === lower)) ||
      MAP_PIN_CATALOG.find(p => p.name.toLowerCase().includes(lower)) ||
      MAP_PIN_CATALOG.find(p => p.match.some(m => lower.includes(m) || m.includes(lower))) ||
      null
    );
  }

  async function runOpenCommand(rawArgs) {
    const text = String(rawArgs || '').trim();
    if (!text) {
      return {
        data: { error: 'Missing destination' },
        cards: [],
        actions: [],
        reply: `Specify where to navigate: \`/open <${labels.performerSingular} name>\` (e.g. \`/open Luxe La Fox\`), \`/open map pin New Zealand\`, \`/open home\`, \`/open ${labels.releasePlural}\`, \`/open photos\`, \`/open videos\`, \`/open ${labels.performerPlural}\`, \`/open map\`, \`/open favorites\`, \`/open age\`, or \`/open search <query>\`.`
      };
    }

    const lower = text.toLowerCase();
    // Direct search query: "/open search Prague" or "/open find Prague"
    const searchMatch = text.match(/^(?:search|find)\s+(.+)$/i);
    if (searchMatch) {
      const q = sanitizeText(searchMatch[1], 80);
      const target = `#/search?q=${encodeURIComponent(q)}`;
      return {
        data: { target, label: `Search: ${q}` },
        cards: [],
        actions: [{ type: 'navigate', target, label: `Opened Search for "${q}"` }],
        reply: `Opening search results for **"${q}"**.`
      };
    }

    // Targeted World Map pin: "/open map pin New Zealand", "/open map New Zealand", "/open map region 22"
    const mapPinMatch = text.match(/^(?:world\s+)?map\s+(?:(pin|location|city|country|region|at|to)\s+)?(.+)$/i);
    if (mapPinMatch) {
      const modeWord = String(mapPinMatch[1] || '').toLowerCase();
      const rawPlace = sanitizeText(mapPinMatch[2], 80);
      if (modeWord === 'region' && /^\d+$/.test(rawPlace)) {
        const regionPin = resolveMapPin(rawPlace);
        const target = regionPin
          ? `#/map?region=${encodeURIComponent(String(regionPin.regionId))}`
          : `#/map?region=${encodeURIComponent(rawPlace)}`;
        const label = regionPin ? regionPin.name : `Region #${rawPlace}`;
        return {
          data: { target, label, pin: regionPin || null },
          cards: [],
          actions: [{ type: 'navigate', target, label: `Opened World Map — ${label}` }],
          reply: `Opening **World Map** focused on **${label}**.`
        };
      }

      const matchedPin = resolveMapPin(rawPlace);
      if (matchedPin) {
        const target = `#/map?location=${encodeURIComponent(matchedPin.id)}`;
        return {
          data: { target, label: matchedPin.name, pin: matchedPin },
          cards: [],
          actions: [{ type: 'navigate', target, label: `Opened World Map — ${matchedPin.name}` }],
          reply: `Opening **World Map** focused on **${matchedPin.name}**.`
        };
      }

      const fallbackTarget = `#/map?location=${encodeURIComponent(rawPlace)}`;
      return {
        data: { target: fallbackTarget, label: rawPlace, pin: null },
        cards: [],
        actions: [{ type: 'navigate', target: fallbackTarget, label: `Opened World Map — ${rawPlace}` }],
        reply: `Opening **World Map** filtered for **"${rawPlace}"**.`
      };
    }

    const directTarget = destRoutes[lower];
    if (directTarget && sanitizeCardHref(directTarget)) {
      return {
        data: { target: directTarget, label: capFirst(lower) },
        cards: [],
        actions: [{ type: 'navigate', target: directTarget, label: `Navigated to ${capFirst(lower)}` }],
        reply: `Navigating to **${capFirst(lower)}**.`
      };
    }

    // Explicit performer prefix ("/open model Luxe La Fox") or direct model name ("/open Luxe La Fox")
    const explicitPerfMatch = text.match(/^(?:model|models|performer|performers|roommate|roommates|pet|pets)\s+(.+)$/i);
    const performerQuery = explicitPerfMatch ? explicitPerfMatch[1].trim() : text;
    const matchedPerformer = await resolvePerformerForOpenWithFallback(performerQuery);
    if (matchedPerformer && matchedPerformer.slug) {
      const perfTarget = sanitizeCardHref(`${labels.performerRoute}${encodeURIComponent(matchedPerformer.slug)}`);
      if (perfTarget) {
        return {
          data: { target: perfTarget, label: matchedPerformer.name, performer: matchedPerformer },
          cards: [buildPerformerCard(matchedPerformer)],
          actions: [{ type: 'navigate', target: perfTarget, label: `Opened ${matchedPerformer.name}` }],
          reply: `Opening **${matchedPerformer.name}**'s ${labels.performerSingular} page.`
        };
      }
    }

    if (explicitPerfMatch) {
      const cleanName = sanitizeText(performerQuery, 60);
      const perfListTarget = sanitizeCardHref(destRoutes[labels.performerPlural] || '#/models');
      return {
        data: { found: false, query: cleanName },
        cards: [],
        actions: [],
        reply: `Could not find a ${labels.performerSingular} matching **"${cleanName}"** in **${studio.name}**. Try \`/open ${labels.performerPlural}\` (${perfListTarget || '#/models'}) to browse all ${labels.performerPlural}.`
      };
    }

    // Fallback: route to filtered catalog search if user passed an unrecognized destination query
    const relBase = String(labels.releaseRoute || '#/sets/').replace(/^#\//, '').replace(/\/$/, '') || 'sets';
    const target = `#/${relBase}?search=${encodeURIComponent(text)}`;
    return {
      data: { target, label: text },
      cards: [],
      actions: [{ type: 'navigate', target, label: `Filtered ${labels.releasePlural} for "${text}"` }],
      reply: `Opening **${studio.name}** ${labels.releasePlural} filtered for **"${sanitizeText(text, 60)}"**.`
    };
  }

  function runThemeCommand(rawArgs) {
    const arg = String(rawArgs || '').trim().toLowerCase();
    if (!arg || arg === 'list' || arg === 'help') {
      const list = Object.values(THEME_LABELS).join(', ');
      return {
        data: { themes: Object.values(THEME_LABELS) },
        cards: [],
        actions: [],
        reply: `Available themes: **${list}**. Use \`/theme <name>\` or \`/theme cycle\`.`
      };
    }
    if (arg === 'cycle' || arg === 'next') {
      return {
        data: { cycle: true },
        cards: [],
        actions: [{ type: 'set_theme', cycle: true, label: 'Cycled gallery theme' }],
        reply: 'Cycled to the next gallery theme.'
      };
    }

    const normalized = arg.startsWith('theme-') && THEME_LABELS[arg] ? arg : VALID_THEME_MAP[arg];
    if (!normalized) {
      return {
        data: { error: 'Unknown theme' },
        cards: [],
        actions: [],
        reply: `Unknown theme **"${sanitizeText(rawArgs, 40)}"**. Try \`/theme fluent dark\`, \`/theme fluent light\`, \`/theme system\`, \`/theme gold\`, or \`/theme list\`.`
      };
    }

    const label = THEME_LABELS[normalized] || normalized;
    return {
      data: { theme: normalized, name: label },
      cards: [],
      actions: [{ type: 'set_theme', theme: normalized, label: `Theme switched to ${label}` }],
      reply: `Switched workspace theme to **${label}**.`
    };
  }

  function runModeCommand(rawArgs) {
    const arg = String(rawArgs || '').trim().toLowerCase();
    if (arg === 'toggle' || !arg) {
      return {
        data: { toggle: true },
        cards: [],
        actions: [{ type: 'set_mode', mode: 'toggle', toggle: true, label: 'Toggled assistant engine' }],
        reply: 'Switched assistant engine mode.'
      };
    }
    const mode = arg.includes('offline') ? 'offline'
      : arg.includes('ollama') ? 'ollama'
      : arg.includes('gemini') ? 'gemini'
      : '';
    if (!mode) {
      return { data: { error: 'Unknown mode' }, cards: [], actions: [], reply: 'Use `/mode gemini`, `/mode offline`, `/mode ollama`, or `/mode toggle`.' };
    }
    const label = mode === 'offline' ? 'Offline Catalog' : (mode === 'ollama' ? 'Local Ollama' : 'Gemini AI');
    return {
      data: { mode },
      cards: [],
      actions: [{ type: 'set_mode', mode, label: `Switched to ${label}` }],
      reply: `Switched assistant engine to **${label}**.`
    };
  }

  function runHelpCommand(rawArgs) {
    const target = String(rawArgs || '').trim().toLowerCase().replace(/^\//, '');
    if (target) {
      const def = catalog.find(c => c.name === target || (c.aliases || []).includes(target));
      if (def) {
        return {
          data: { command: def },
          cards: [],
          reply: `**/${def.name}** — ${def.description}\n- **Syntax:** \`${def.syntax}\`\n- **Example:** \`${def.example}\`${def.aliases.length ? `\n- **Aliases:** ${def.aliases.map(a => `\`/${a}\``).join(', ')}` : ''}`
        };
      }
    }

    const byCat = { Attributes: [], Discovery: [], Navigation: [], Voice: [] };
    for (const c of catalog) {
      if (byCat[c.category]) byCat[c.category].push(c);
    }
    const lines = [`**${studio.name}** — Assistant Slash Commands & Natural Aliases:`];
    lines.push(`- **Performer Attributes:** ${byCat.Attributes.map(c => `\`/${c.name}\``).join(', ')}`);
    lines.push(`- **Catalog & Relational:** ${byCat.Discovery.map(c => `\`/${c.name}\``).join(', ')}`);
    lines.push(`- **UI Navigation & Controls:** ${byCat.Navigation.map(c => `\`/${c.name}\``).join(', ')}`);
    if (byCat.Voice.length > 0) {
      lines.push(`- **Voice (Qwen3-TTS):** ${byCat.Voice.map(c => `\`/${c.name}\``).join(', ')}`);
    }
    lines.push(`Try examples: \`/bust D+\`, \`/height 165-172\`, \`/whois Elena Vance\`, \`/collections of Elena Vance\`, \`/open map\`, or *"models with 34D bust"*.`);
    return { data: { count: catalog.length }, cards: [], reply: lines.join('\n') };
  }

  async function executeParsedCommand(parsed, engineName) {
    if (parsed.unknown) {
      return {
        ok: true,
        engine: engineName,
        commandUsed: `/${parsed.unknown}`,
        reply: `Unknown command \`/${sanitizeText(parsed.unknown, 30)}\`. Type \`/\` to browse commands or run \`/help\`.`,
        cards: [],
        actions: [],
        toolsUsed: ['command_registry']
      };
    }

    const { command, args } = parsed;
    const toolsUsed = [`cmd:${command}`];
    let out = { reply: '', cards: [], actions: [] };

    switch (command) {
      case 'bust':
        out = await runAttributeSearch({ bust: args });
        break;
      case 'measurements':
        out = await runAttributeSearch({ measurements: args });
        break;
      case 'height':
        out = await runAttributeSearch({ height: args });
        break;
      case 'weight':
        out = await runAttributeSearch({ weight: args });
        break;
      case 'ethnicity':
        out = await runAttributeSearch({ ethnicity: args });
        break;
      case 'age':
        out = await runAttributeSearch({ age: args });
        break;
      case 'country':
        out = await runAttributeSearch({ country: args });
        break;
      case 'traits': {
        const filters = parseTraitsArgs(args);
        if (Object.keys(filters).length === 0) {
          out = {
            reply: 'Specify key:value pairs, e.g. `/traits bust:D+ height:165+ country:Czechia`.',
            cards: []
          };
        } else {
          out = await runAttributeSearch(filters);
        }
        break;
      }
      case 'whois': {
        if (!args) {
          out = { reply: `Specify a ${labels.performerSingular} name, e.g. \`/whois Elena Vance\`.`, cards: [] };
          break;
        }
        const detail = await executeTool('get_performer_detail', { nameOrSlug: args }, { offlineOnly: true });
        if (detail.data?.found) {
          const p = detail.data;
          out = {
            reply: formatPerformerBioReply(p, { studio, labels }),
            cards: [buildPerformerCard(p)]
          };
        } else {
          out = { reply: `No ${labels.performerSingular} matched **"${sanitizeText(args, 60)}"**.`, cards: [] };
        }
        break;
      }
      case 'collections': {
        const ofMatch = args.match(/^of\s+(.+)$/i);
        if (ofMatch) {
          out = await runPerformerCollections(ofMatch[1]);
        } else {
          const kind = /^(tags?|locations?|years?)$/i.test(args) ? (args.toLowerCase().endsWith('s') ? args.toLowerCase() : `${args.toLowerCase()}s`) : 'all';
          const colRes = await executeTool('list_collections', { kind, limit: 8 }, { offlineOnly: true });
          const lines = [`Top collections in **${studio.name}**:`];
          if (colRes.data.tags?.length) lines.push(`- **Tags:** ${colRes.data.tags.slice(0, 6).map(t => `${t.name} (${t.count})`).join(', ')}`);
          if (colRes.data.locations?.length) lines.push(`- **Locations:** ${colRes.data.locations.slice(0, 6).map(l => `${l.name} (${l.count})`).join(', ')}`);
          if (colRes.data.years?.length) lines.push(`- **Years:** ${colRes.data.years.slice(0, 6).map(y => `${y.year} (${y.count})`).join(', ')}`);
          out = { reply: lines.join('\n'), cards: colRes.cards };
        }
        break;
      }
      case 'releases': {
        if (!args) {
          out = { reply: `Specify a ${labels.performerSingular} or filter, e.g. \`/releases Elena Vance\`.`, cards: [] };
          break;
        }
        const relRes = await executeTool('search_releases', { keyword: args, limit: 6 }, { offlineOnly: true });
        if (relRes.data.releases.length > 0) {
          const lines = [`Found **${relRes.data.releases.length}** ${labels.releasePlural} matching **"${sanitizeText(args, 60)}"**:`];
          for (const r of relRes.data.releases) {
            const extra = [r.performer, r.year, r.location, r.rating ? `★ ${r.rating}` : ''].filter(Boolean).join(' · ');
            lines.push(`- **${r.title}**${extra ? ` — ${extra}` : ''}`);
          }
          out = { reply: lines.join('\n'), cards: relRes.cards };
        } else {
          out = { reply: `No ${labels.releasePlural} matched **"${sanitizeText(args, 60)}"**.`, cards: [] };
        }
        break;
      }
      case 'costars':
        out = await runCostarsQuery(args);
        break;
      case 'compare':
        out = await runCompareQuery(args);
        break;
      case 'search': {
        const yearFlag = (args.match(/--year\s+(\d{4})/i) || [])[1] || '';
        const typeFlag = (args.match(/--type\s+(photo|video)/i) || [])[1] || '';
        const countryFlag = (args.match(/--country\s+("[^"]+"|'[^']+'|\S+)/i) || [])[1] || '';
        const cleanCountry = countryFlag.replace(/^['"]|['"]$/g, '').trim();
        const cleanKw = args.replace(/--(?:year|type|country)\s+(?:"[^"]+"|'[^']+'|\S+)/gi, '').trim();
        const relRes = await executeTool('search_releases', {
          keyword: cleanKw,
          year: yearFlag,
          type: typeFlag.toLowerCase(),
          location: cleanCountry,
          limit: 6
        }, { offlineOnly: true });
        const list = Array.isArray(relRes.data?.releases) ? relRes.data.releases : [];
        const lines = list.length > 0
          ? [`Found **${list.length}** ${labels.releasePlural}:`, ...list.map(r => `- **${r.title}**${r.performer ? ` — ${r.performer}` : ''}${r.year ? ` (${r.year})` : ''}`)]
          : [`No ${labels.releasePlural} matched **"${sanitizeText(args, 60)}"**.`];
        out = { reply: lines.join('\n'), cards: relRes.cards };
        break;
      }
      case 'random':
        out = await runRandomPick(args);
        break;

      case 'top': {
        const wantPerf = /performer|model|roommate|pet/i.test(args);
        if (wantPerf) {
          const pRes = await executeTool('search_performers', { sortBy: 'rating', limit: 6 }, { offlineOnly: true });
          out = {
            reply: pRes.data.performers.length
              ? `Top-rated ${labels.performerPlural} in **${studio.name}**:\n` + pRes.data.performers.map(p => `- **${p.name}**${p.rating ? ` · ★ ${p.rating}` : ''}`).join('\n')
              : `No ${labels.performerPlural} found.`,
            cards: pRes.cards
          };
        } else {
          const rRes = await executeTool('search_releases', { sortBy: 'rating', limit: 6 }, { offlineOnly: true });
          out = {
            reply: rRes.data.releases.length
              ? `Top-rated ${labels.releasePlural} in **${studio.name}**:\n` + rRes.data.releases.map(r => `- **${r.title}**${r.rating ? ` · ★ ${r.rating}` : ''}`).join('\n')
              : `No ${labels.releasePlural} found.`,
            cards: rRes.cards
          };
        }
        break;
      }
      case 'upcoming': {
        const upRes = await executeTool('get_upcoming_releases', { search: args, limit: 6 }, { offlineOnly: engineName === 'offline' });
        out = {
          reply: upRes.data.items.length
            ? `Upcoming ${labels.releasePlural} on **${studio.name}**:\n` + upRes.data.items.map(u => `- **${u.title}** (${u.releaseDate})`).join('\n')
            : `No upcoming ${labels.releasePlural} cached for **${studio.name}**.`,
          cards: upRes.cards
        };
        break;
      }
      case 'tags':
      case 'locations': {
        const filterArg = sanitizeText(args, 60);
        const cRes = await executeTool('list_collections', { kind: command, filter: filterArg, limit: 8 }, { offlineOnly: true });
        const list = cRes.data[command] || [];
        const lines = list.length
          ? [`Top ${command}${filterArg ? ` matching **"${filterArg}"**` : ''} in **${studio.name}**:`, ...list.map(it => `- **${it.name || it.year}** (${it.count})`)]
          : [`No ${command}${filterArg ? ` matching **"${filterArg}"**` : ''} recorded yet in **${studio.name}**.`];
        out = { reply: lines.join('\n'), cards: cRes.cards };
        break;
      }
      case 'years': {
        const yearArg = String(args || '').trim();
        if (/^\d{4}$/.test(yearArg)) {
          const rRes = await executeTool('search_releases', { year: yearArg, limit: 6 }, { offlineOnly: true });
          const list = Array.isArray(rRes.data?.releases) ? rRes.data.releases : [];
          const lines = list.length
            ? [`${capFirst(labels.releasePlural)} from **${yearArg}** in **${studio.name}**:`, ...list.map(r => `- **${r.title}**${r.location ? ` — ${r.location}` : ''}`)]
            : [`No ${labels.releasePlural} recorded for **${yearArg}** in **${studio.name}**.`];
          out = { reply: lines.join('\n'), cards: rRes.cards };
        } else {
          const cRes = await executeTool('list_collections', { kind: 'years', limit: 8 }, { offlineOnly: true });
          const list = cRes.data.years || [];
          const lines = list.length
            ? [`Top years in **${studio.name}**:`, ...list.map(it => `- **${it.year}** (${it.count})`)]
            : [`No years recorded yet in **${studio.name}**.`];
          out = { reply: lines.join('\n'), cards: cRes.cards };
        }
        break;
      }
      case 'stats': {
        const st = await executeTool('get_vault_stats', {}, { offlineOnly: engineName === 'offline' });
        const d = st.data;
        const lines = [
          `**${d.studio}** Vault Summary:`,
          `- **${d.releaseCount}** ${d.releaseLabel}${d.localCount !== null ? ` (${d.localCount} local)` : ''}`,
          `- **${d.performerCount}** ${d.performerLabel}`,
          d.tagCount ? `- **${d.tagCount}** tags` : '',
          d.locationCount ? `- **${d.locationCount}** locations` : '',
          d.yearRange ? `- Span: **${d.yearRange}**` : ''
        ].filter(Boolean);
        out = { reply: lines.join('\n'), cards: [] };
        break;
      }
      case 'gaps':
        out = await runGapsCommand(args);
        break;
      case 'open':
        out = await runOpenCommand(args);
        break;
      case 'theme':
        out = runThemeCommand(args);
        break;
      case 'mode':
        out = runModeCommand(args);
        break;
      case 'speak': {
        const spokenText = sanitizeText(args, 500);
        out = {
          reply: spokenText ? `Speaking: *"${spokenText}"*` : 'Reading the latest assistant reply aloud.',
          cards: [],
          actions: [{ type: 'tts_speak', text: spokenText, label: spokenText ? 'Spoke custom text' : 'Reading latest reply' }]
        };
        break;
      }
      case 'mute':
        out = {
          reply: 'Voice playback stopped.',
          cards: [],
          actions: [{ type: 'tts_stop', label: 'Stopped voice playback' }]
        };
        break;
      case 'voice': {
        const speaker = sanitizeText(args, 48);
        if (!speaker) {
          out = {
            reply: 'Specify a Local Qwen3-TTS speaker name, e.g. `/voice Vivian`, `/voice Serena`, or `/voice Ryan`.',
            cards: [],
            actions: []
          };
        } else {
          out = {
            reply: `Switched Local Qwen3-TTS speaker voice to **${speaker}**.`,
            cards: [],
            actions: [{ type: 'tts_voice', voice: speaker, label: `Voice set to ${speaker}` }]
          };
        }
        break;
      }
      case 'clear':
        out = {
          reply: 'Conversation cleared.',
          cards: [],
          actions: [{ type: 'clear_history', label: 'Cleared chat history' }]
        };
        break;
      case 'help':
        out = runHelpCommand(args);
        break;
      default: {
        const extOut = extended.execute(command, args);
        out = extOut || runHelpCommand(args);
        break;
      }
    }

    return {
      ok: true,
      engine: engineName,
      commandUsed: `/${command}`,
      reply: out.reply || 'Done.',
      cards: dedupeCards(out.cards || []),
      actions: Array.isArray(out.actions) ? out.actions : [],
      toolsUsed
    };
  }

  return {
    catalog,
    parseSlashCommand: (msg, customAliases) => parseSlashCommand(msg, catalog, customAliases),
    expandCustomAliases,
    parseNaturalLanguageAlias,
    executeParsedCommand,
    runAttributeSearch,
    runPerformerCollections,
    runCostarsQuery,
    runCompareQuery,
    runRandomPick,
    runGapsCommand,
    runOpenCommand,
    runThemeCommand
  };
}

module.exports = {
  CUP_RANK,
  VALID_THEME_MAP,
  THEME_LABELS,
  sanitizeCustomAliases,
  expandCustomAliases,
  parseSlashCommand,
  parseMeasurementString,
  parseBustQuery,
  parseHeightQuery,
  parseWeightQuery,
  parseAgeQuery,
  parseTraitsArgs,
  parseNaturalLanguageAlias,
  formatPerformerBioReply,
  getCommandCatalog,
  createCommandRunner
};
