// HTTP-Schicht: dieselben Pfade wie YGOPRODeck, also /api/v7/<endpunkt>.php
import { createServer } from 'node:http';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { ApiError, NOT_FOUND, queryCards, validateParameters } from './query.js';

const compress = promisify(gzip);
const CACHED = 'public, max-age=1800';

function rejectParameters(params) {
  if (params.size > 0) throw new ApiError('This endpoint does not accept any parameters.');
}

function cardSetInfo(db, params) {
  const code = params.get('setcode')?.toLowerCase();
  if (!code) throw new ApiError("No valid parameter set. This API accepts the following parameters: 'setcode'.");
  for (const card of db.cards) {
    const set = card.card_sets?.find((entry) => entry.set_code.toLowerCase() === code);
    if (set) {
      const { set_name, set_code, set_rarity, set_price } = set;
      return { id: card.id, name: card.name, set_name, set_code, set_rarity, set_price };
    }
  }
  throw new ApiError(NOT_FOUND);
}

/** `store.database()` liefert den aktuellen Stand, `store.cards(sprache)` die Karten dazu. */
export function createApp(store, { publicUrl } = {}) {
  const endpoints = {
    'cardinfo.php': async (params, url) => {
      validateParameters(params);
      const cards = await store.cards(params.get('language')?.toLowerCase());
      return [queryCards(store.database(), cards, params, url), CACHED];
    },
    'randomcard.php': (params) => {
      rejectParameters(params);
      const { cards } = store.database();
      const { misc_info, ...card } = cards[Math.floor(Math.random() * cards.length)];
      return [{ data: [card] }, 'no-store'];
    },
    'cardsets.php': (params) => (rejectParameters(params), [store.database().sets, CACHED]),
    'cardsetsinfo.php': (params) => [cardSetInfo(store.database(), params), CACHED],
    'archetypes.php': (params) => (rejectParameters(params), [store.database().archetypes, CACHED]),
    'checkDBVer.php': (params) => (rejectParameters(params), [[store.database().version], 'no-store']),
  };

  async function answer(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') throw new ApiError('Only GET is supported.', 405);
    let url;
    try {
      url = new URL(request.url, publicUrl ?? `http://${request.headers.host ?? 'localhost'}`);
    } catch {
      throw new ApiError('Invalid URL.');
    }
    if (url.pathname === '/') {
      return [{ endpoints: Object.keys(endpoints).map((name) => `/api/v7/${name}`) }, CACHED];
    }
    const name = /^\/api\/v7\/([^/]+)$/.exec(url.pathname)?.[1];
    if (!name || !Object.hasOwn(endpoints, name)) throw new ApiError('Unknown endpoint.', 404);
    return endpoints[name](url.searchParams, url);
  }

  return createServer(async (request, response) => {
    let status = 200;
    let body;
    let cacheControl = 'no-store';
    try {
      [body, cacheControl] = await answer(request);
    } catch (error) {
      status = error instanceof ApiError ? error.status : 500;
      if (status === 500) console.error(error);
      body = { error: status === 500 ? 'Internal server error.' : error.message };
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
