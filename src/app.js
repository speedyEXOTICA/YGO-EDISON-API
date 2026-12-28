// HTTP-Schicht: dieselben Pfade wie YGOPRODeck, also /api/v7/<endpunkt>.php
import { createServer } from 'node:http';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { withCurrentText } from './database.js';
import { ApiError, notFound, queryCards, validateParameters } from './query.js';

const compress = promisify(gzip);
const CACHED = 'public, max-age=1800';

const languageOf = (params) => params.get('language')?.toLowerCase();
const textsOf = (params) => params.get('texts')?.trim().toLowerCase();

function cardSetInfo(cards, params) {
  const code = params.get('setcode')?.toLowerCase();
  if (!code) {
    throw new ApiError("The parameter 'setcode' is missing.", "Der Parameter 'setcode' fehlt.");
  }
  for (const card of cards) {
    const set = Array.isArray(card.card_sets)
      ? card.card_sets.find((entry) =>
        entry && typeof entry.set_code === 'string' && entry.set_code.toLowerCase() === code
      )
      : undefined;
    if (set) {
      const { set_name, set_code, set_rarity, set_price } = set;
      return { id: card.id, name: card.name, set_name, set_code, set_rarity, set_price };
    }
  }
  throw notFound();
}

/** `store.database()` liefert den aktuellen Stand, `store.cards(sprache)` die Karten dazu. */
export function createApp(store, { publicUrl } = {}) {
  const cardsFor = async (params, accepted) => {
    validateParameters(params, accepted);
    const cards = await store.cards(languageOf(params));
    return textsOf(params) === 'current' ? cards.map(withCurrentText) : cards;
  };
  const fixed = (key) => (params) => {
    validateParameters(params, []);
    return [store.database()[key], CACHED];
  };
  const endpoints = {
    'cardinfo.php': async (params, url) => {
      const cards = await cardsFor(params);
      return [queryCards(store.database(), cards, params, url), CACHED];
    },
    'randomcard.php': async (params) => {
      const cards = await cardsFor(params, ['language', 'texts']);
      if (cards.length === 0) throw notFound();
      const { misc_info, ...card } = cards[Math.floor(Math.random() * cards.length)];
      return [{ data: [card] }, 'no-store'];
    },
    'cardsets.php': fixed('sets'),
    'cardsetsinfo.php': async (params) => [cardSetInfo(await cardsFor(params, ['setcode', 'language']), params), CACHED],
    'archetypes.php': fixed('archetypes'),
    'checkDBVer.php': (params) => {
      validateParameters(params, []);
      return [[store.database().version], 'no-store'];
    },
  };

  function parseUrl(request) {
    try {
      const address = request.socket.localAddress;
      const authority = address.includes(':') ? `[${address}]` : address;
      const base = publicUrl ?? `http://${authority}:${request.socket.localPort}`;
      const parsed = new URL(request.url, base);
      return new URL(`${parsed.pathname}${parsed.search}${parsed.hash}`, base);
    } catch {
      throw new ApiError('Invalid URL.', 'Ungültige Adresse.');
    }
  }

  async function answer(request, url) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      throw new ApiError('Only GET is supported.', 'Nur GET wird unterstützt.', 405);
    }
    if (url.pathname === '/') {
      return [{ endpoints: Object.keys(endpoints).map((name) => `/api/v7/${name}`) }, CACHED];
    }
    const name = /^\/api\/v7\/([^/]+)$/.exec(url.pathname)?.[1];
    if (!name || !Object.hasOwn(endpoints, name)) {
      throw new ApiError('Unknown endpoint.', 'Unbekannter Endpunkt.', 404);
    }
    return endpoints[name](url.searchParams, url);
  }

  return createServer(async (request, response) => {
    let status = 200;
    let body;
    let cacheControl = 'no-store';
    let url;
    try {
      url = parseUrl(request);
      [body, cacheControl] = await answer(request, url);
    } catch (cause) {
      let error = cause;
      if (!(error instanceof ApiError)) {
        console.error(error);
        error = new ApiError('Internal server error.', 'Interner Serverfehler.', 500);
      }
      status = error.status;
      body = { error: url && languageOf(url.searchParams) === 'de' ? error.german : error.message };
    }
    let payload = Buffer.from(JSON.stringify(body));
    const headers = {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': cacheControl,
      vary: 'Accept-Encoding',
    };
    if (payload.length > 1024 && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '')) {
      payload = await compress(payload);
      headers['content-encoding'] = 'gzip';
    }
    headers['content-length'] = payload.length;
    response.writeHead(status, headers);
    response.end(request.method === 'HEAD' ? undefined : payload);
  });
}
