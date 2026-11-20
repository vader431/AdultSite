---
name: studiosites-permalinks-engine
description: >-
  Configure and maintain the universal HTML5 History API routing and clean permalinks engine. Use
  when customizing URL structures, updating slug generation algorithms, adding new client-side
  route patterns, or verifying Express fallback catch-all routing.
---

# StudioSites Permalinks Engine & Routing Skill

This skill details the architecture and management of clean, human-readable permalinks and client-side HTML5 History routing across all StudioSites vaults.

## 1. System Architecture

The permalink engine consists of three coordinated tiers:
1. **Client-Side Router (`client/js/router.js`):** Intercepts internal links, dispatches pushState/popState events, and exposes `window.navigateTo(url)`.
2. **Admin Permalinks Panel (`client/js/admin_permalinks.js`):** WordPress-style settings panel allowing visual configuration of URL structures and preview testing.
3. **Server Configuration API (`/api/config/permalinks`):** Persists configuration in `config/permalinks.json` and supplies route definitions to client scripts.

---

## 2. Supported Permalink Formats

The router supports 4 standard permalink structures for scenes and performers:

| Format ID | Structure | Scene URL Example | Performer URL Example |
| :--- | :--- | :--- | :--- |
| `default` | Plain Numeric Query/Path | `/scenes/111` | `/performers/42` |
| `numeric_slug` | ID + Hyphenated Slug | `/scenes/111-summer-breeze` | `/performers/42-eva-green` |
| `clean_slug` | Pure Descriptive Slug | `/scenes/summer-breeze` | `/performers/eva-green` |
| `hierarchical` | Date Tree + Slug | `/scenes/2024/08/summer-breeze` | `/performers/eva-green` |

---

## 3. Slug Generation & Collision Invariant

Slugs are generated using strict sanitization rules:
```javascript
function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')           // Replace spaces with -
    .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
    .replace(/\-\-+/g, '-')         // Replace multiple - with single -
    .replace(/^-+/, '')             // Trim - from start
    .replace(/-+$/, '');            // Trim - from end
}
```

### Collision Resolution Standard
When two items produce the same slug:
1. Append sequential suffix: `summer-breeze-2`, `summer-breeze-3`.
2. For scenes, fall back to prepending release year or numeric ID if collision persists: `2024-summer-breeze`.

---

## 4. Express Fallback Catch-All Routing Invariant

To ensure client-side deep links (e.g. `http://localhost:3000/scenes/111-summer-breeze`) load cleanly upon direct page reload without 404 errors, every studio's `server/app.js` must implement the catch-all router **strictly after all API and static routes**:

```javascript
// 1. Static and API endpoints (MUST COME FIRST)
app.use(express.static(...));
app.use('/api', apiRouter);

// 2. Fallback SPA Catch-All (MUST BE IMMEDIATELY BEFORE app.listen)
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
});

const server = app.listen(PORT, HOST, () => ...);
```

---

## 5. Ecosystem Propagation & Testing

When updating router files or testing permalink configurations across all 9 vaults:

```bash
# Propagate router updates to all 9 studios
node scripts/deploy_permalinks.js

# Test permalinks endpoints across all 9 studios
node scripts/test_permalinks_status.js
```
