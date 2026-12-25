/**
 * Developer API Settings & Interactive API Explorer System
 */

function escapeApiExplorerHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getApiExplorerAuthHeaders(extra = {}) {
  const headers = { ...extra };
  if (window._apiAdminPasscode) headers['X-Admin-Passcode'] = window._apiAdminPasscode;
  if (window._apiExplorerKey || window._lastCreatedSecretKey) {
    headers['X-API-Key'] = window._apiExplorerKey || window._lastCreatedSecretKey;
  }
  return headers;
}

window.promptApiExplorerAuth = function() {
  const input = document.getElementById('apiExplorerAuthInput');
  const mode = document.getElementById('apiExplorerAuthModeSelect')?.value || 'passcode';
  const val = (input ? input.value : '').trim();
  if (!val) return;
  if (mode === 'passcode') {
    window._apiAdminPasscode = val;
  } else {
    window._apiExplorerKey = val;
  }
  window.renderApiSettings();
};

window.renderApiSettings = async function() {
  const container = document.getElementById('apiKeysTableContainer');
  if (!container) return;

  container.innerHTML = `
    <div style="padding:20px; text-align:center; color:var(--text-muted); font-size:13px;">
      <div class="spinner" style="margin: 0 auto 8px auto;"></div>
      Loading active API keys...
    </div>
  `;

  try {
    const res = await fetch('/api/v1/keys', { headers: getApiExplorerAuthHeaders() });
    if (res.status === 401) {
      container.innerHTML = `
        <div style="background:rgba(245,158,11,0.08); border:1px dashed rgba(245,158,11,0.4); border-radius:8px; padding:20px; text-align:center;">
          <p style="font-size:13px; font-weight:700; color:var(--text-main); margin:0 0 6px;">Authentication Required</p>
          <p style="font-size:12px; color:var(--text-muted); margin:0 0 12px;">Enter your <code>ADMIN_PASSCODE</code> or an existing API key (kept in memory only for this tab).</p>
          <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
            <select id="apiExplorerAuthModeSelect" style="padding:6px 10px; background:rgba(0,0,0,0.4); border:1px solid var(--border-light); border-radius:6px; color:#fff; font-size:12px;">
              <option value="passcode">Admin Passcode</option>
              <option value="apikey">API Key</option>
            </select>
            <input type="password" id="apiExplorerAuthInput" placeholder="Enter credential..." autocomplete="off" style="padding:6px 10px; min-width:220px; background:rgba(0,0,0,0.4); border:1px solid var(--border-light); border-radius:6px; color:#fff; font-size:12px;">
            <button type="button" class="btn-primary" onclick="window.promptApiExplorerAuth()" style="font-size:12px; padding:6px 14px;">Unlock Keys</button>
          </div>
        </div>
      `;
      return;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to load API keys');

    const keys = data.keys || [];
    window._userApiKeys = keys;

    if (keys.length === 0) {
      container.innerHTML = `
        <div style="background:rgba(0,0,0,0.2); border:1px dashed var(--border-light); border-radius:8px; padding:24px; text-align:center;">
          <p style="font-size:13px; font-weight:700; color:var(--text-main); margin-bottom:4px;">No Active API Keys Found</p>
          <p style="font-size:12px; color:var(--text-muted); margin-bottom:14px;">Generate an API key to allow external scripts, mobile apps, or home automation tools to interact with your vault.</p>
          <button type="button" class="btn-primary" onclick="window.openCreateApiKeyModal()" style="font-size:12px; padding:6px 14px;">
            + Generate First API Key
          </button>
        </div>
      `;
      return;
    }

    const rowsHtml = keys.map(k => {
      const createdDate = k.created_at ? new Date(k.created_at).toLocaleDateString() : 'N/A';
      const lastUsed = k.last_used_at ? new Date(k.last_used_at).toLocaleString() : 'Never';
      const scopePills = (k.scopes || 'read:sets').split(',').map(s => `
        <span style="background:rgba(56, 189, 248, 0.15); color:var(--accent-cyan); border:1px solid rgba(56, 189, 248, 0.3); font-size:10px; font-weight:700; padding:1px 5px; border-radius:3px; font-family:var(--font-mono);">
          ${escapeApiExplorerHtml(s.trim())}
        </span>
      `).join(' ');

      return `
        <tr style="border-bottom:1px solid var(--border-light);">
          <td style="padding:10px 12px; font-weight:700; color:#fff;">${escapeApiExplorerHtml(k.name)}</td>
          <td style="padding:10px 12px; font-family:var(--font-mono); color:var(--accent-cyan); font-size:12px;">${escapeApiExplorerHtml(k.key_prefix)}...</td>
          <td style="padding:10px 12px;">${scopePills}</td>
          <td style="padding:10px 12px; font-size:12px; color:var(--text-muted);">${createdDate}</td>
          <td style="padding:10px 12px; font-size:12px; color:var(--text-muted);">${lastUsed}</td>
          <td style="padding:10px 12px; text-align:right;">
            <button type="button" class="btn-secondary" onclick="window.revokeApiKeyFromUI(${k.id})" style="padding:4px 10px; font-size:11px; color:#ef4444;" title="Revoke API Key">
              Revoke
            </button>
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div style="overflow-x:auto;">
        <table style="width:100%; border-collapse:collapse; font-size:13px; text-align:left;">
          <thead>
            <tr style="border-bottom:1px solid var(--border-light); color:var(--text-muted); font-size:11px; text-transform:uppercase; letter-spacing:0.05em;">
              <th style="padding:8px 12px;">Key Name</th>
              <th style="padding:8px 12px;">Prefix Mask</th>
              <th style="padding:8px 12px;">Scopes</th>
              <th style="padding:8px 12px;">Created</th>
              <th style="padding:8px 12px;">Last Used</th>
              <th style="padding:8px 12px; text-align:right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    console.error('renderApiSettings error:', err);
    container.innerHTML = `
      <div style="padding:16px; text-align:center; color:#ef4444; font-size:13px;">
        Failed to load API keys: ${escapeApiExplorerHtml(err.message)}
      </div>
    `;
  }
};

window.openCreateApiKeyModal = function() {
  const modalId = 'createApiKeyModal';
  let modal = document.getElementById(modalId);
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = modalId;
  modal.className = 'settings-modal';
  modal.style.display = 'flex';
  modal.style.zIndex = '999999';

  modal.innerHTML = `
    <div class="settings-overlay" onclick="document.getElementById('${modalId}').remove()"></div>
    <div class="settings-dialog" style="max-width:520px; padding:24px;">
      <div class="settings-dialog-header" style="margin-bottom:16px;">
        <h3 style="font-size:18px; color:#fff; font-weight:800;">🔑 Create New API Key</h3>
        <button class="lb-btn lb-btn-close" onclick="document.getElementById('${modalId}').remove()">&times;</button>
      </div>

      <div id="apiKeyModalFormBody">
        <div class="form-group" style="margin-bottom:16px;">
          <label style="font-size:12px; font-weight:700; color:var(--text-muted); margin-bottom:4px; display:block;">Key Name / Label</label>
          <input type="text" id="apiKeyNameInput" placeholder="e.g. HomeAssistant Script, Mobile App" style="width:100%; padding:8px 12px; background:rgba(0,0,0,0.4); border:1px solid var(--border-light); border-radius:6px; color:#fff; font-size:13px;" value="Vault Client Key">
        </div>

        <div class="form-group" style="margin-bottom:20px;">
          <label style="font-size:12px; font-weight:700; color:var(--text-muted); margin-bottom:6px; display:block;">API Scopes &amp; Permissions</label>
          <div style="display:flex; flex-direction:column; gap:8px;">
            <label style="display:flex; align-items:center; gap:8px; font-size:13px; color:#fff; cursor:pointer;">
              <input type="checkbox" id="scopeReadSets" checked style="accent-color:var(--accent-cyan);">
              <span><code>read:sets</code> (Query media sets, titles, covers &amp; video durations)</span>
            </label>
            <label style="display:flex; align-items:center; gap:8px; font-size:13px; color:#fff; cursor:pointer;">
              <input type="checkbox" id="scopeReadPerformers" checked style="accent-color:var(--accent-cyan);">
              <span><code>read:performers</code> (Access performer profiles, biometrics &amp; countries)</span>
            </label>
            <label style="display:flex; align-items:center; gap:8px; font-size:13px; color:#fff; cursor:pointer;">
              <input type="checkbox" id="scopeReadVault" checked style="accent-color:var(--accent-cyan);">
              <span><code>read:vault</code> (View storage volume telemetry &amp; catalog gap statistics)</span>
            </label>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn-secondary" onclick="document.getElementById('${modalId}').remove()">Cancel</button>
          <button type="button" class="btn-primary" onclick="window.submitCreateApiKey()">Generate Secret Key</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
};

window.submitCreateApiKey = async function() {
  const nameInput = document.getElementById('apiKeyNameInput');
  const name = (nameInput ? nameInput.value : '').trim() || 'API Key';

  const scopes = [];
  if (document.getElementById('scopeReadSets')?.checked) scopes.push('read:sets');
  if (document.getElementById('scopeReadPerformers')?.checked) scopes.push('read:performers');
  if (document.getElementById('scopeReadVault')?.checked) scopes.push('read:vault');

  const scopeStr = scopes.join(',') || 'read:sets';

  try {
    const res = await fetch('/api/v1/keys', {
      method: 'POST',
      headers: getApiExplorerAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ name, scopes: scopeStr })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to create key');

    const key = data.key;
    window._lastCreatedSecretKey = key.secret;

    const modalBody = document.getElementById('apiKeyModalFormBody');
    if (modalBody) {
      modalBody.innerHTML = `
        <div style="background:rgba(16, 185, 129, 0.12); border:1px solid rgba(16, 185, 129, 0.35); border-radius:8px; padding:14px; margin-bottom:16px;">
          <div style="color:#34d399; font-weight:800; font-size:14px; margin-bottom:4px;">✨ API Key Created Successfully</div>
          <p style="font-size:12px; color:var(--text-muted);">Please copy your secret key now. For security, it will not be displayed again.</p>
        </div>

        <div style="margin-bottom:16px;">
          <label style="font-size:11px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">YOUR SECRET API KEY</label>
          <div style="display:flex; gap:8px;">
            <input type="text" id="generatedSecretKeyInput" readonly value="${escapeApiExplorerHtml(key.secret)}" style="flex:1; padding:8px 12px; background:rgba(0,0,0,0.6); border:1px solid var(--accent-cyan); border-radius:6px; color:#38bdf8; font-family:var(--font-mono); font-size:12px; font-weight:700;">
            <button type="button" class="btn-primary" onclick="navigator.clipboard.writeText(document.getElementById('generatedSecretKeyInput')?.value || ''); showToast('API key copied to clipboard!');">Copy</button>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end;">
          <button type="button" class="btn-primary" onclick="document.getElementById('createApiKeyModal').remove(); window.renderApiSettings();">Done</button>
        </div>
      `;
    }
  } catch (err) {
    showToast('Error creating API key: ' + err.message);
  }
};

window.revokeApiKeyFromUI = async function(id) {
  const ok = typeof window.adminConfirm === 'function'
    ? await window.adminConfirm({
        title: 'Revoke API Key?',
        message: 'External applications using this key will immediately lose access.',
        confirmLabel: 'Revoke Key',
        danger: true
      })
    : false;
  if (!ok) return;

  try {
    const res = await fetch(`/api/v1/keys/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getApiExplorerAuthHeaders()
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to revoke key');
    showToast('API Key revoked');
    window.renderApiSettings();
  } catch (err) {
    showToast('Revocation failed: ' + err.message);
  }
};

window.openApiExplorerModal = function() {
  const modalId = 'apiExplorerModal';
  let modal = document.getElementById(modalId);
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = modalId;
  modal.className = 'settings-modal';
  modal.style.display = 'flex';
  modal.style.zIndex = '999999';

  const defaultKey = window._lastCreatedSecretKey || '';

  modal.innerHTML = `
    <div class="settings-overlay" onclick="document.getElementById('${modalId}').remove()"></div>
    <div class="settings-dialog api-explorer-dialog">
      <div class="settings-dialog-header" style="margin-bottom:16px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:20px;">🔍</span>
          <div>
            <h3 style="font-size:18px; color:#fff; font-weight:800; margin:0;">Interactive REST API v1 Explorer</h3>
            <p style="font-size:12px; color:var(--text-muted); margin:0;">Test API endpoints, inspect request/response headers, and preview live JSON outputs using API keys.</p>
          </div>
        </div>
        <button class="lb-btn lb-btn-close" onclick="document.getElementById('${modalId}').remove()">&times;</button>
      </div>

      <div class="api-explorer-body">
        <!-- Left Sidebar: Controls & Headers Config -->
        <div class="api-explorer-sidebar">
          <div class="form-group">
            <label style="font-size:11px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">HTTP Method &amp; Endpoint Preset</label>
            <div style="display:flex; gap:6px;">
              <select id="explorerMethodSelect" style="width:80px; padding:8px; background:rgba(0,0,0,0.5); border:1px solid var(--border-light); border-radius:6px; color:#34d399; font-weight:800; font-family:var(--font-mono); font-size:12px;">
                <option value="GET" selected>GET</option>
                <option value="POST">POST</option>
                <option value="DELETE">DELETE</option>
              </select>
              <select id="explorerEndpointSelect" onchange="window.updateApiExplorerParamsUI()" style="flex:1; padding:8px; background:rgba(0,0,0,0.5); border:1px solid var(--border-light); border-radius:6px; color:#fff; font-size:12px;">
                <option value="/api/v1/sets">/api/v1/sets (Paginated Sets Catalog)</option>
                <option value="/api/v1/sets/1">/api/v1/sets/:id (Single Set Detail)</option>
                <option value="/api/v1/performers">/api/v1/performers (Performer Roster)</option>
                <option value="/api/v1/performers/monika">/api/v1/performers/:slug (Performer Profile)</option>
                <option value="/api/v1/search">/api/v1/search (Unified Search)</option>
                <option value="/api/v1/vault/health">/api/v1/vault/health (Vault Telemetry)</option>
                <option value="/api/v1/keys">/api/v1/keys (Active Key Roster)</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label style="font-size:11px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">Authentication Auth Mode</label>
            <select id="explorerAuthTypeSelect" style="width:100%; padding:8px; background:rgba(0,0,0,0.5); border:1px solid var(--border-light); border-radius:6px; color:#fff; font-size:12px;">
              <option value="x-api-key" selected>X-API-Key Request Header</option>
              <option value="bearer">Authorization: Bearer Request Header</option>
              <option value="query">URL Query Parameter (?api_key=...)</option>
            </select>
          </div>

          <div class="form-group">
            <label style="font-size:11px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">API Key Secret Token</label>
            <input type="text" id="explorerApiKeyInput" value="${defaultKey}" placeholder="Paste API Key e.g. itc_live_..." style="width:100%; padding:8px; background:rgba(0,0,0,0.5); border:1px solid var(--border-light); border-radius:6px; color:#38bdf8; font-family:var(--font-mono); font-size:12px; font-weight:700;">
            <div style="font-size:10px; color:var(--text-dim); margin-top:3px;">Leave blank to test without key (expects 401 response).</div>
          </div>

          <div class="form-group">
            <label style="font-size:11px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">URL Query Parameters</label>
            <input type="text" id="explorerQueryParamsInput" value="page=1&limit=5&fields=id,set_number,title,cover_image" placeholder="page=1&limit=5&fields=id,title" style="width:100%; padding:8px; background:rgba(0,0,0,0.5); border:1px solid var(--border-light); border-radius:6px; color:#fff; font-size:12px; font-family:var(--font-mono);">
          </div>

          <div class="form-group" id="explorerBodyGroup" style="display:none;">
            <label style="font-size:11px; font-weight:700; color:var(--text-muted); display:block; margin-bottom:4px;">JSON Request Body</label>
            <textarea id="explorerRequestBodyInput" rows="3" placeholder='{"name":"New Integration Key","scopes":"read:sets"}' style="width:100%; padding:8px; background:rgba(0,0,0,0.5); border:1px solid var(--border-light); border-radius:6px; color:#facc15; font-family:var(--font-mono); font-size:11.5px;"></textarea>
          </div>

          <button type="button" class="btn-primary" onclick="window.executeApiExplorerTest()" style="margin-top:auto; padding:10px; font-weight:700; font-size:13px;">
            ⚡ Execute Test Request
          </button>
        </div>

        <!-- Right Output Pane: JSON Preview & Header Viewer -->
        <div class="api-explorer-output-pane">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid var(--border-light);">
            <div class="api-explorer-tabs" style="border:none; padding:0; margin:0;">
              <button class="api-explorer-tab-btn active" id="explorerTabJsonBtn" onclick="window.switchApiExplorerOutputTab('json')">
                📄 JSON Payload
              </button>
              <button class="api-explorer-tab-btn" id="explorerTabHeadersBtn" onclick="window.switchApiExplorerOutputTab('headers')">
                📑 Request &amp; Response Headers
              </button>
              <button class="api-explorer-tab-btn" id="explorerTabCurlBtn" onclick="window.switchApiExplorerOutputTab('curl')">
                💻 cURL Command
              </button>
            </div>

            <div style="display:flex; align-items:center; gap:8px;">
              <span id="explorerStatusBadge" style="font-size:11px; font-family:var(--font-mono); font-weight:700; color:var(--text-muted);">
                READY
              </span>
              <button type="button" class="btn-secondary" onclick="window.copyActiveApiExplorerOutput()" style="padding:3px 8px; font-size:11px;" title="Copy active response view">
                📋 Copy
              </button>
            </div>
          </div>

          <!-- Output View 1: Formatted JSON Response -->
          <pre id="explorerResponseJson" class="api-explorer-code-block" style="display:block;">Click "Execute Test Request" on the left to run live API call.</pre>

          <!-- Output View 2: Headers Table -->
          <div id="explorerHeadersView" style="display:none; flex:1; overflow:auto;">
            <div style="margin-bottom:12px;">
              <h5 style="font-size:11px; font-weight:700; color:var(--accent-cyan); text-transform:uppercase; margin-bottom:6px;">Outgoing Request Headers</h5>
              <table class="api-headers-table" id="explorerReqHeadersTable">
                <thead><tr><th>Header Name</th><th>Value</th></tr></thead>
                <tbody><tr><td colspan="2" style="color:var(--text-muted);">No request executed yet.</td></tr></tbody>
              </table>
            </div>

            <div>
              <h5 style="font-size:11px; font-weight:700; color:#34d399; text-transform:uppercase; margin-bottom:6px;">Incoming Response Headers</h5>
              <table class="api-headers-table" id="explorerResHeadersTable">
                <thead><tr><th>Header Name</th><th>Value</th></tr></thead>
                <tbody><tr><td colspan="2" style="color:var(--text-muted);">No response received yet.</td></tr></tbody>
              </table>
            </div>
          </div>

          <!-- Output View 3: Copyable cURL Command -->
          <pre id="explorerCurlView" class="api-explorer-code-block" style="display:none; color:#38bdf8;">curl -X GET "http://localhost:3000/api/v1/sets?page=1&limit=5" -H "X-API-Key: &lt;your_key&gt;"</pre>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById('explorerMethodSelect')?.addEventListener('change', (e) => {
    const bodyGrp = document.getElementById('explorerBodyGroup');
    if (bodyGrp) {
      bodyGrp.style.display = e.target.value === 'POST' ? 'block' : 'none';
    }
  });
};

window.switchApiExplorerOutputTab = function(tab) {
  window._activeExplorerTab = tab;
  const jsonView = document.getElementById('explorerResponseJson');
  const headersView = document.getElementById('explorerHeadersView');
  const curlView = document.getElementById('explorerCurlView');

  const jsonBtn = document.getElementById('explorerTabJsonBtn');
  const headersBtn = document.getElementById('explorerTabHeadersBtn');
  const curlBtn = document.getElementById('explorerTabCurlBtn');

  if (jsonView) jsonView.style.display = tab === 'json' ? 'block' : 'none';
  if (headersView) headersView.style.display = tab === 'headers' ? 'block' : 'none';
  if (curlView) curlView.style.display = tab === 'curl' ? 'block' : 'none';

  if (jsonBtn) jsonBtn.classList.toggle('active', tab === 'json');
  if (headersBtn) headersBtn.classList.toggle('active', tab === 'headers');
  if (curlBtn) curlBtn.classList.toggle('active', tab === 'curl');
};

window.updateApiExplorerParamsUI = function() {
  const select = document.getElementById('explorerEndpointSelect');
  const input = document.getElementById('explorerQueryParamsInput');
  const methodSelect = document.getElementById('explorerMethodSelect');
  if (!select || !input) return;

  const val = select.value;
  if (methodSelect && val === '/api/v1/keys' && methodSelect.value === 'POST') {
    const bodyInput = document.getElementById('explorerRequestBodyInput');
    if (bodyInput) bodyInput.value = JSON.stringify({ name: 'External HomeAssistant Sync', scopes: 'read:sets,read:performers' }, null, 2);
  }

  if (val === '/api/v1/sets') {
    input.value = 'page=1&limit=5&sortBy=newest&fields=id,set_number,title,cover_image';
  } else if (val === '/api/v1/performers') {
    input.value = 'page=1&limit=5&fields=id,name,country,sets_count';
  } else if (val === '/api/v1/search') {
    input.value = 'q=Monika&limit=5';
  } else {
    input.value = '';
  }
};

window.executeApiExplorerTest = async function() {
  const method = document.getElementById('explorerMethodSelect')?.value || 'GET';
  const endpoint = document.getElementById('explorerEndpointSelect')?.value || '/api/v1/sets';
  const apiKey = (document.getElementById('explorerApiKeyInput')?.value || '').trim();
  const authType = document.getElementById('explorerAuthTypeSelect')?.value || 'x-api-key';
  const queryParams = (document.getElementById('explorerQueryParamsInput')?.value || '').trim();
  const bodyText = (document.getElementById('explorerRequestBodyInput')?.value || '').trim();

  const statusBadge = document.getElementById('explorerStatusBadge');
  const jsonView = document.getElementById('explorerResponseJson');
  const reqHeadersTable = document.querySelector('#explorerReqHeadersTable tbody');
  const resHeadersTable = document.querySelector('#explorerResHeadersTable tbody');
  const curlView = document.getElementById('explorerCurlView');

  if (jsonView) jsonView.textContent = 'Executing request...';
  if (statusBadge) {
    statusBadge.textContent = 'PENDING';
    statusBadge.style.color = '#facc15';
  }

  let finalUrl = endpoint;
  if (queryParams) {
    finalUrl += (finalUrl.includes('?') ? '&' : '?') + queryParams;
  }

  const reqHeaders = {
    'Accept': 'application/json'
  };

  if (method === 'POST') {
    reqHeaders['Content-Type'] = 'application/json';
  }

  if (apiKey) {
    if (authType === 'x-api-key') {
      reqHeaders['X-API-Key'] = apiKey;
    } else if (authType === 'bearer') {
      reqHeaders['Authorization'] = `Bearer ${apiKey}`;
    } else if (authType === 'query') {
      finalUrl += (finalUrl.includes('?') ? '&' : '?') + `api_key=${encodeURIComponent(apiKey)}`;
    }
  }

  // Build Request Headers Table
  if (reqHeadersTable) {
    reqHeadersTable.innerHTML = Object.entries(reqHeaders).map(([k, v]) => `
      <tr>
        <td style="color:var(--accent-cyan); font-weight:700;">${k}</td>
        <td style="color:#fff;">${v}</td>
      </tr>
    `).join('');
  }

  // Build cURL Command
  let curlCmd = `curl -i -X ${method} "${window.location.origin}${finalUrl}"`;
  Object.entries(reqHeaders).forEach(([k, v]) => {
    curlCmd += ` \\\n  -H "${k}: ${v}"`;
  });
  if (method === 'POST' && bodyText) {
    curlCmd += ` \\\n  -d '${bodyText.replace(/'/g, "\\'")}'`;
  }
  if (curlView) curlView.textContent = curlCmd;

  const startTime = performance.now();

  try {
    const fetchOpts = {
      method,
      headers: reqHeaders
    };
    if (method === 'POST' && bodyText) {
      fetchOpts.body = bodyText;
    }

    const res = await fetch(finalUrl, fetchOpts);
    const latency = Math.round(performance.now() - startTime);
    const json = await res.json().catch(() => ({ error: 'Invalid JSON Response' }));

    // Build Response Headers Table
    if (resHeadersTable) {
      const resHeaderRows = [];
      res.headers.forEach((val, key) => {
        resHeaderRows.push(`
          <tr>
            <td style="color:#34d399; font-weight:700;">${key}</td>
            <td style="color:#fff;">${val}</td>
          </tr>
        `);
      });
      resHeaderRows.push(`
        <tr>
          <td style="color:#34d399; font-weight:700;">x-response-time</td>
          <td style="color:#fff;">${latency}ms</td>
        </tr>
      `);
      resHeadersTable.innerHTML = resHeaderRows.join('');
    }

    if (statusBadge) {
      statusBadge.textContent = `${res.status} ${res.statusText} (${latency}ms)`;
      statusBadge.style.color = res.ok ? '#34d399' : '#ef4444';
    }

    if (jsonView) {
      jsonView.textContent = JSON.stringify(json, null, 2);
      jsonView.style.color = res.ok ? '#34d399' : '#fb7185';
    }
  } catch (err) {
    if (statusBadge) {
      statusBadge.textContent = 'ERROR';
      statusBadge.style.color = '#ef4444';
    }
    if (jsonView) {
      jsonView.textContent = 'Request error: ' + err.message;
      jsonView.style.color = '#ef4444';
    }
  }
};

window.copyActiveApiExplorerOutput = function() {
  const tab = window._activeExplorerTab || 'json';
  let text = '';
  if (tab === 'json') {
    text = document.getElementById('explorerResponseJson')?.textContent || '';
  } else if (tab === 'curl') {
    text = document.getElementById('explorerCurlView')?.textContent || '';
  } else if (tab === 'headers') {
    text = (document.getElementById('explorerHeadersView')?.innerText || '');
  }
  if (text) {
    navigator.clipboard.writeText(text);
    showToast('Copied to clipboard!');
  }
};
