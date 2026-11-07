/**
 * Girlsway Official Gamma Algolia API & Asset Provider
 * Direct zero-key connection via auto-negotiated dynamic Algolia client key from window.env.
 * Ingests official release dates, star cast chemistry, 1080p covers, and episodic synopses.
 */

const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");

const CACHE_DIR = path.join(__dirname, "..", "..", "cache", "metadata");
const CATALOG_CACHE = path.join(CACHE_DIR, "girlsway_catalog.json");

if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });

let cachedAppId = "TSMKFA364Q";
let cachedApiKey = null;
let keyExpiresAt = 0;

function httpsGet(url, options = {}) {
  return new Promise((resolve, reject) => {
    https.get(url, {
      ...options,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        ...(options.headers || {})
      },
      timeout: options.timeout || 12000
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(httpsGet(res.headers.location, options));
      }
      const chunks = [];
      res.on("data", c => chunks.push(c));
      res.on("end", () => resolve({ statusCode: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on("error", reject).on("timeout", () => reject(new Error("Request timed out")));
  });
}

function httpsPost(url, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = https.request({
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method: "POST",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Content-Type": "application/json",
        ...headers
      },
      timeout: 12000
    }, res => {
      const chunks = [];
      res.on("data", c => chunks.push(c));
      res.on("end", () => resolve({ statusCode: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on("error", reject);
    req.on("timeout", () => { req.destroy(); reject(new Error("Request timed out")); });
    req.write(body);
    req.end();
  });
}

async function getGirlswayAlgoliaKey(force = false) {
  const now = Date.now();
  if (!force && cachedApiKey && now < keyExpiresAt) {
    return { appId: cachedAppId, apiKey: cachedApiKey };
  }

  try {
    const res = await httpsGet("https://www.girlsway.com");
    const html = res.body.toString("utf8");
    const match = html.match(/window\.env\s*=\s*({.+?});/s);
    if (match) {
      const parsed = JSON.parse(match[1]);
      const alg = parsed.api && parsed.api.algolia;
      if (alg && alg.apiKey) {
        cachedAppId = alg.applicationID || cachedAppId;
        cachedApiKey = alg.apiKey;
        keyExpiresAt = now + (23 * 3600 * 1000);
        return { appId: cachedAppId, apiKey: cachedApiKey };
      }
    }
  } catch (err) {
    console.warn("[GirlswayProvider] Failed to extract Algolia key:", err.message);
  }

  return { appId: cachedAppId, apiKey: cachedApiKey };
}

async function fetchCatalog(limit = 100, force = false) {
  if (!force && fs.existsSync(CATALOG_CACHE)) {
    try {
      const stats = fs.statSync(CATALOG_CACHE);
      if (Date.now() - stats.mtimeMs < 24 * 3600 * 1000) {
        return JSON.parse(fs.readFileSync(CATALOG_CACHE, "utf8"));
      }
    } catch (_) {}
  }

  const { appId, apiKey } = await getGirlswayAlgoliaKey();
  if (!apiKey) return [];

  const postBody = JSON.stringify({
    requests: [
      {
        indexName: "all_scenes_latest_desc",
        params: `filters=segment%3Aadulttime&query=&hitsPerPage=${limit}&facetFilters=%5B%5B%22sitename%3Agirlsway%22%5D%5D`
      }
    ]
  });

  try {
    const res = await httpsPost(`https://${appId}-dsn.algolia.net/1/indexes/*/queries`, postBody, {
      "X-Algolia-Application-Id": appId,
      "X-Algolia-API-Key": apiKey,
      "Referer": "https://www.girlsway.com/",
      "Origin": "https://www.girlsway.com"
    });

    if (res.statusCode === 200) {
      const json = JSON.parse(res.body.toString("utf8"));
      const hits = json.results && json.results[0] && json.results[0].hits;
      if (Array.isArray(hits) && hits.length > 0) {
        fs.writeFileSync(CATALOG_CACHE, JSON.stringify(hits, null, 2), "utf8");
        return hits;
      }
    }
  } catch (err) {
    console.warn("[GirlswayProvider] Algolia query failed:", err.message);
  }

  if (fs.existsSync(CATALOG_CACHE)) {
    try { return JSON.parse(fs.readFileSync(CATALOG_CACHE, "utf8")); } catch (_) {}
  }
  return [];
}

async function searchModelScenes(modelName, limit = 8) {
  if (!modelName) return [];
  const slug = String(modelName).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const cacheFile = path.join(CACHE_DIR, `model_scenes_${slug}.json`);

  if (fs.existsSync(cacheFile)) {
    try {
      const stats = fs.statSync(cacheFile);
      if (Date.now() - stats.mtimeMs < 24 * 3600 * 1000) {
        return JSON.parse(fs.readFileSync(cacheFile, "utf8"));
      }
    } catch (_) {}
  }

  const { appId, apiKey } = await getGirlswayAlgoliaKey();
  if (!apiKey) return [];

  const postBody = JSON.stringify({
    requests: [
      {
        indexName: "all_scenes_latest_desc",
        params: `filters=segment%3Aadulttime&query=${encodeURIComponent(modelName)}&hitsPerPage=${limit}&facetFilters=%5B%5B%22sitename%3Agirlsway%22%5D%5D`
      }
    ]
  });

  try {
    const res = await httpsPost(`https://${appId}-dsn.algolia.net/1/indexes/*/queries`, postBody, {
      "X-Algolia-Application-Id": appId,
      "X-Algolia-API-Key": apiKey,
      "Referer": "https://www.girlsway.com/",
      "Origin": "https://www.girlsway.com"
    });

    if (res.statusCode === 200) {
      const json = JSON.parse(res.body.toString("utf8"));
      const hits = json.results && json.results[0] && json.results[0].hits;
      if (Array.isArray(hits)) {
        const parsedHits = hits.map(hit => {
          let cover = null;
          const pic = hit.pictures;
          if (pic) {
            const relPath = (pic.nsfw && pic.nsfw.top && pic.nsfw.top['1920x1080']) || pic['1920x1080'] || pic['638x360'] || pic.resized;
            if (relPath) {
              cover = relPath.startsWith('http') ? relPath : `https://transform.gammacdn.com/movies${relPath}`;
            }
          }
          return {
            id: hit.clip_id || hit.objectID,
            title: hit.title,
            release_date: hit.release_date || (hit.date ? hit.date.slice(0, 10) : null),
            description: hit.description || hit.movie_desc || '',
            cover_image: cover,
            duration: hit.length || hit.clip_length || 1800,
            actors: (hit.actors || []).map(a => a.name),
            director: (hit.directors || []).map(d => d.name).join(', ') || 'Bree Mills',
            series_name: hit.serie_name || hit.movie_title || null,
            rating: 9.6
          };
        });
        fs.writeFileSync(cacheFile, JSON.stringify(parsedHits, null, 2), "utf8");
        return parsedHits;
      }
    }
  } catch (err) {
    console.warn(`[GirlswayProvider] Algolia search failed for ${modelName}:`, err.message);
  }

  if (fs.existsSync(cacheFile)) {
    try { return JSON.parse(fs.readFileSync(cacheFile, "utf8")); } catch (_) {}
  }
  return [];
}

function matchRelease(catalog, title, modelName) {
  if (!catalog || !Array.isArray(catalog)) return null;
  const cleanTitle = (title || "").toLowerCase().trim();
  const cleanModel = (modelName || "").toLowerCase().trim();

  for (const item of catalog) {
    const itemTitle = (item.title || "").toLowerCase().trim();
    const itemActors = (item.actors || []).map(a => (a.name || "").toLowerCase().trim());

    if (itemTitle && cleanTitle.includes(itemTitle)) {
      if (!cleanModel || itemActors.some(a => a.includes(cleanModel) || cleanModel.includes(a))) {
        return item;
      }
    }
  }
  return null;
}

module.exports = {
  getGirlswayAlgoliaKey,
  fetchCatalog,
  searchModelScenes,
  matchRelease
};
