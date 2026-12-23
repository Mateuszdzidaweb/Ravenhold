// Where each web request goes: the map editor, the account endpoints, or a page or file of the game.
import path from 'node:path';
import { IS_DEV_SERVER } from '../config.js';
import { serveBuiltFile } from './built-files.js';
import { answerFailure } from './json.js';
import { isPrivateFile } from './private-files.js';

const EDITOR_ADDRESS = /(^|\/)editor(\.html)?(\/|$)|\/src\/editor\//;

const EDITOR_PAGES = {
  '/editor': '/editor.html',
  '/editor/affixes': '/src/editor/affixes.html',
};

// the content review page, and the players' item guide
const PAGES = {
  '/dashboard': '/dashboard.html',
  '/guide': '/guide.html',
};

const PUBLIC_PAGE = /^\/(how-to-play|the-world)(?:\.html|\/)?$/;

// `vite`: the dev server's, or null in production.
export function createRequestHandler({ handleAccountApi, handleEditorApi, vite }) {
  // An error nothing catches would stop the server for everyone.
  return function answerRequest(req, res) {
    try {
      handleRequest(req, res);
    } catch (error) {
      answerFailure(res, 'request', error);
    }
  };

  function handleRequest(req, res) {
    const address = normaliseAddress(addressOf(req));
    if (EDITOR_ADDRESS.test(address)) {
      if (!IS_DEV_SERVER) return refuse(res);
      if (address.startsWith('/editor/api/')) {
        handleEditorApi(req, res, address).catch(error => answerFailure(res, 'editor api', error));
        return;
      }
      showPage(req, EDITOR_PAGES[withoutLastSlash(address)]);
    }
    if (req.url.startsWith('/api/')) {
      handleAccountApi(req, res).catch(error => answerFailure(res, 'api', error));
      return;
    }
    if (redirectPublicPage(req, res)) return;
    showPage(req, PAGES[withoutLastSlash(addressOf(req))]);
    if (vite) {
      if (isPrivateFile(address, decode(addressOf(req)))) return refuse(res);
      vite.middlewares(req, res);
    } else {
      serveBuiltFile(req, res);
    }
  }
}

const addressOf = req => req.url.split('?')[0];
const queryOf = req => req.url.slice(addressOf(req).length);
const withoutLastSlash = address => address.replace(/\/$/, '');

// Decoded, lower-case and with single slashes: the Mac's file system ignores case and Vite decodes addresses, so
// /EDITOR, /editor%2ehtml, //src/editor/x.js and /@fs/<project>/editor.html would all reach the editor's files.
function normaliseAddress(address) {
  return path.posix.normalize(decode(address).replace(/\\/g, '/').replace(/\/+/g, '/')).toLowerCase();
}

function decode(address) {
  try {
    return decodeURIComponent(address);
  } catch {
    return address; // not a real address: judged as it is
  }
}

function refuse(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
}

function showPage(req, file) {
  if (file) req.url = file + queryOf(req);
}

// Search engines should see one address for each public page: the others lead to it. True when it answered.
function redirectPublicPage(req, res) {
  const address = addressOf(req);
  const page = address.match(PUBLIC_PAGE);
  if (!page) return false;
  const canonical = `/${page[1]}`;
  if (address !== canonical) {
    res.writeHead(308, { Location: canonical + queryOf(req) });
    res.end();
    return true;
  }
  showPage(req, `${canonical}.html`);
  return false;
}
