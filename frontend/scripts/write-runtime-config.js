const fs = require('node:fs');
const path = require('node:path');

const isRenderBuild = process.env.RENDER === 'true';
const apiHost = process.env.API_HOST?.trim();
const socketHost = process.env.SOCKET_HOST?.trim();

if (isRenderBuild && (!apiHost || !socketHost)) {
  throw new Error('API_HOST and SOCKET_HOST must be set for a Render build.');
}

function getOrigin(value, name) {
  const url = new URL(value || 'http://localhost:5000');
  if (isRenderBuild && url.protocol !== 'https:') {
    throw new Error(`${name} must use HTTPS on Render.`);
  }
  return url.origin;
}

const apiOrigin = getOrigin(apiHost, 'API_HOST');
const socketUrl = getOrigin(socketHost, 'SOCKET_HOST');
const runtimeConfig = {
  apiBaseUrl: `${apiOrigin}/api`,
  socketUrl
};

const destination = path.resolve(__dirname, '../public/runtime-config.js');
fs.writeFileSync(
  destination,
  `window.teamPulseConfig = ${JSON.stringify(runtimeConfig)};\n`,
  'utf8'
);
