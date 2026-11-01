/**
 * StudioGateway Nginx Config Deployer for Single-Performer Portals
 */

const fs = require('node:fs');
const path = require('node:path');

const GATEWAY_CONF_D = 'C:\\Users\\User\\Desktop\\StudioGateway\\nginx\\conf.d';

if (!fs.existsSync(GATEWAY_CONF_D)) {
  console.log('[StudioGateway] Directory not found, skipping Nginx config deployment.');
  process.exit(0);
}

const performersConf = `# ==============================================================================
# Single-Performer Dedicated Portals (Ports 3020-3029)
# ==============================================================================

upstream upstream_jennasativa {
    server host.docker.internal:3020 max_fails=0;
    keepalive 16;
}

upstream upstream_anitapearl {
    server host.docker.internal:3021 max_fails=0;
    keepalive 16;
}

upstream upstream_evalovia {
    server host.docker.internal:3022 max_fails=0;
    keepalive 16;
}

upstream upstream_abigailmac {
    server host.docker.internal:3023 max_fails=0;
    keepalive 16;
}

upstream upstream_miamalkova {
    server host.docker.internal:3024 max_fails=0;
    keepalive 16;
}

# 1. Jenna Sativa (:3020)
server {
    listen 80;
    server_name jennasativa.localhost;

    location / {
        proxy_pass http://upstream_jennasativa;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_http_version 1.1;
    }
}

# 2. Anita Pearl (:3021)
server {
    listen 80;
    server_name anitapearl.localhost;

    location / {
        proxy_pass http://upstream_anitapearl;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_http_version 1.1;
    }
}

# 3. Eva Lovia (:3022)
server {
    listen 80;
    server_name evalovia.localhost;

    location / {
        proxy_pass http://upstream_evalovia;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_http_version 1.1;
    }
}

# 4. Abigail Mac (:3023)
server {
    listen 80;
    server_name abigailmac.localhost;

    location / {
        proxy_pass http://upstream_abigailmac;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_http_version 1.1;
    }
}

# 5. Mia Malkova (:3024)
server {
    listen 80;
    server_name miamalkova.localhost;

    location / {
        proxy_pass http://upstream_miamalkova;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_http_version 1.1;
    }
}
`;

fs.writeFileSync(path.join(GATEWAY_CONF_D, 'performers.conf'), performersConf, 'utf8');
console.log('+ Created StudioGateway/nginx/conf.d/performers.conf');

// Update default.conf to add /performers/ subpaths if not already present
const defaultConfPath = path.join(GATEWAY_CONF_D, 'default.conf');
let defaultConf = fs.readFileSync(defaultConfPath, 'utf8');

const subpathBlock = `
    # =========================================================================
    # Single-Performer Subdirectory Routing (Dual-Mode Access)
    # =========================================================================
    location ^~ /performers/jennasativa/ {
        proxy_pass http://upstream_jennasativa/;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Prefix /performers/jennasativa;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_http_version 1.1;
    }
`;

if (!defaultConf.includes('/performers/jennasativa/')) {
  // Insert before the last closing brace of server block
  const lastBraceIdx = defaultConf.lastIndexOf('}');
  if (lastBraceIdx !== -1) {
    defaultConf = defaultConf.slice(0, lastBraceIdx) + subpathBlock + '\n}\n';
    fs.writeFileSync(defaultConfPath, defaultConf, 'utf8');
    console.log('+ Added /performers/ subpath routing to StudioGateway/nginx/conf.d/default.conf');
  }
} else {
  console.log('✓ /performers/ subpath already registered in default.conf');
}
