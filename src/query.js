// Filter, Sortierung und Fehlermeldungen von cardinfo.php (YGOPRODeck API v7).
import { german } from './database.js';
import { LANGUAGES } from './upstream.js';

/** Fehler mit englischer und deutscher Meldung; die Sprache wählt app.js anhand von `language`. */
export class ApiError extends Error {
  constructor(english, german, status = 400) {
    super(english);
    this.german = german;
    this.status = status;
  }
}

const PARAMETERS = [
  'name', 'fname', 'id', 'konami_id', 'desc', 'type', 'atk', 'def', 'level', 'race', 'attribute',
  'link', 'linkmarker', 'scale', 'cardset', 'archetype', 'banlist', 'format', 'sort', 'sortorder',
  'misc', 'staple', 'has_effect', 'startdate', 'enddate', 'dateregion', 'language', 'texts', 'num', 'offset',
];
const IGNORED = new Set(['utm_source', 'cachebust']);
const BANLISTS = ['tcg', 'ocg', 'goat', 'edison'];
const ATTRIBUTES = ['dark', 'earth', 'fire', 'light', 'water', 'wind', 'divine'];
const COMPARE = {
  lt: (a, b) => a < b,
  lte: (a, b) => a <= b,
  gt: (a, b) => a > b,
  gte: (a, b) => a >= b,
  '': (a, b) => a === b,
};

export const notFound = () => new ApiError(
  'No card matching your query was found in the database.',
  'Zu dieser Abfrage wurde keine Karte gefunden.',
);

const fold = (text) => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const quoted = (values) => values.map((value) => `'${value}'`).join(', ');
const misc = (card) => card.misc_info[0];

const invalid = (key, value, accepted) => new ApiError(
  `${key} value of ${value} is invalid. Accepted values (not case sensitive): ${quoted(accepted)}.`,
  `Der Wert ${value} ist für ${key} ungültig. Erlaubt sind (Groß- und Kleinschreibung egal): ${quoted(accepted)}.`,
);

function choice(params, key, accepted) {
  const value = params.get(key);
  if (value === null) return null;
  if (!accepted.includes(fold(value))) throw invalid(key, value, accepted);
  return fold(value);
}

/** Mehrere Werte, durch Komma getrennt. Mit language=de gelten auch die deutschen Begriffe. */
function choices(params, key, accepted) {
  if (!params.has(key)) return null;
  const allowed = new Map(accepted.map((value) => [fold(value), fold(value)]));
  if (params.get('language')?.toLowerCase() === 'de') {
    for (const value of accepted) {
      const term = german.terms[key][value] ?? german.terms[key][value.toUpperCase()];
      if (term && !allowed.has(fold(term))) allowed.set(fold(term), fold(value));
    }
  }
  return new Set(params.get(key).split(',').map((value) => {
    if (!allowed.has(fold(value))) throw invalid(key, value, [...allowed.keys()]);
    return allowed.get(fold(value));
  }));
}

function numeric(params, key) {
  if (!params.has(key)) return null;
  const match = /^(lte|gte|lt|gt)?(-?\d+)$/.exec(params.get(key).trim().toLowerCase());
  if (!match) {
    throw new ApiError(
      `${key} must be a number, optionally prefixed with lt, lte, gt or gte.`,
      `${key} muss eine Zahl sein, auf Wunsch mit lt, lte, gt oder gte davor.`,
    );
  }
  const compare = COMPARE[match[1] ?? ''];
  const expected = Number(match[2]);
  return (value) => value !== undefined && value !== null && compare(value, expected);
}

function date(params, key) {
  const value = params.get(key);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (value !== null && (!match || !isRealDate(match))) {
    throw new ApiError(
      `${key} must be a date in the form YYYY-mm-dd.`,
      `${key} muss ein Datum in der Form JJJJ-MM-TT sein.`,
    );
  }
  return value;
}

function isRealDate([, year, month, day]) {
  if (Number(year) === 0) return false;
  const parsed = new Date(0);
  parsed.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  return parsed.getUTCFullYear() === Number(year)
    && parsed.getUTCMonth() === Number(month) - 1
    && parsed.getUTCDate() === Number(day);
}

function wholeNumber(params, key, minimum) {
  const value = params.get(key);
  if (!/^\d+$/.test(value) || Number(value) < minimum) {
    throw new ApiError(
      `${key} must be a whole number of at least ${minimum}.`,
      `${key} muss eine ganze Zahl ab ${minimum} sein.`,
    );
  }
  return Number(value);
}

/** Prüft Parameternamen und Sprache. Standard sind die Parameter von cardinfo.php. */
export function validateParameters(params, accepted = PARAMETERS) {
  for (const key of params.keys()) {
    if (!accepted.includes(key) && !IGNORED.has(key)) {
      throw new ApiError(
        `Parameter '${key}' not recognized. This endpoint accepts the following parameters: ${quoted(accepted) || 'none'}.`,
        `Der Parameter '${key}' ist unbekannt. Dieser Endpunkt kennt folgende Parameter: ${quoted(accepted) || 'keine'}.`,
      );
    }
  }
  choice(params, 'language', ['en', ...Object.keys(LANGUAGES)]);
  choice(params, 'texts', ['2010', 'current']);
}

function buildFilters(db, cards, params) {
  const filters = [];
  const add = (condition, filter) => condition && filters.push(filter);

  const names = params.has('name') && new Set(params.get('name').split('|').map(fold));
  add(names, (card) => names.has(fold(card.name)));
  const fragment = params.has('fname') && fold(params.get('fname'));
  add(params.has('fname'), (card) => fold(card.name).includes(fragment));
  const text = params.has('desc') && fold(params.get('desc'));
  add(params.has('desc'), (card) => fold(card.desc).includes(text));

  const ids = params.has('id') && new Set(params.get('id').split(',').map(Number));
  add(ids, (card) => card.card_images.some((image) => ids.has(image.id)));
  const konamiIds = params.has('konami_id') && new Set(params.get('konami_id').split(',').map(Number));
  add(konamiIds, (card) => konamiIds.has(misc(card).konami_id));

  const types = choices(params, 'type', [...new Set(cards.map((card) => card.type))].sort());
  add(types, (card) => types.has(fold(card.type)));
  const races = choices(params, 'race', [...new Set(cards.map((card) => card.race).filter(Boolean))].sort());
  add(races, (card) => card.race && races.has(fold(card.race)));
  const attributes = choices(params, 'attribute', ATTRIBUTES);
  add(attributes, (card) => card.attribute && attributes.has(fold(card.attribute)));

  for (const [key, field] of [['atk', 'atk'], ['def', 'def'], ['level', 'level'], ['link', 'linkval'], ['scale', 'scale']]) {
    const matches = numeric(params, key);
    add(matches, (card) => matches(card[field]));
  }

  const markers = params.has('linkmarker') && params.get('linkmarker').split(',').map(fold);
  add(markers, (card) => markers.every((marker) => card.linkmarkers?.some((own) => fold(own) === marker)));
  const set = params.has('cardset') && fold(params.get('cardset'));
  add(params.has('cardset'), (card) =>
    Array.isArray(card.card_sets) && card.card_sets.some((own) => own && fold(own.set_name) === set)
  );
  const archetype = params.has('archetype') && fold(params.get('archetype'));
  add(params.has('archetype'), (card) => card.archetype && fold(card.archetype) === archetype);

  const banlist = choice(params, 'banlist', BANLISTS);
  add(banlist, (card) => card.banlist_info?.[`ban_${banlist}`]);
  const pool = db.formats.get(choice(params, 'format', [...db.formats.keys()]));
  add(pool, (card) => pool.has(card.id));

  add(choice(params, 'staple', ['yes']), (card) => misc(card).staple);
  const hasEffect = choice(params, 'has_effect', ['true', 'false', '1', '0']);
  add(hasEffect, (card) => Boolean(misc(card).has_effect) === ['true', '1'].includes(hasEffect));

  const region = choice(params, 'dateregion', ['tcg', 'ocg']) ?? 'tcg';
  const start = date(params, 'startdate');
  const end = date(params, 'enddate');
  add(start || end, (card) => {
    const released = misc(card)[`${region}_date`];
    return Boolean(released) && (!start || released >= start) && (!end || released <= end);
  });
  return filters;
}

const byNumber = (field) => (a, b) => (a[field] ?? -1) - (b[field] ?? -1);
const newest = (card) => misc(card).tcg_date ?? misc(card).ocg_date ?? '';
const SORTS = {
  atk: byNumber('atk'),
  def: byNumber('def'),
  level: byNumber('level'),
  id: byNumber('id'),
  type: (a, b) => a.type.localeCompare(b.type, 'en'),
  new: (a, b) => newest(b).localeCompare(newest(a)),
};

/** Liefert die Antwort von cardinfo.php. `url` wird für next_page gebraucht. */
export function queryCards(db, cards, params, url) {
  validateParameters(params);
  if (params.has('num') !== params.has('offset')) {
    throw new ApiError(
      "You cannot use only one of 'offset' or 'num'. You must use both or none.",
      "'offset' und 'num' gehen nur zusammen.",
    );
  }
  const num = params.has('num') ? wholeNumber(params, 'num', 1) : null;
  const offset = num === null ? 0 : wholeNumber(params, 'offset', 0);
  const withMisc = choice(params, 'misc', ['yes']) !== null;
  const sort = choice(params, 'sort', ['name', ...Object.keys(SORTS)]);
  const descending = choice(params, 'sortorder', ['asc', 'desc']) === 'desc';

  const filters = buildFilters(db, cards, params);
  let found = cards.filter((card) => filters.every((filter) => filter(card)));
  if (found.length === 0) throw notFound();

  // Die Quelldaten sind bereits nach Name sortiert; sort() ist stabil.
  if (sort && sort !== 'name') found.sort(SORTS[sort]);
  if (descending) found.reverse();

  const total = found.length;
  if (num !== null) found = found.slice(offset, offset + num);
  if (found.length === 0) throw notFound();

  const format = choice(params, 'format', [...db.formats.keys()]);
  const points = db.points.get(format);
  const pointsKey = format === 'genesys' ? 'genesys_points' : 'genesys_ocg_points';
  const data = found.map((card) => {
    const { misc_info: [info], ...rest } = card;
    if (!withMisc) return rest;
    return { ...rest, misc_info: [points ? { ...info, [pointsKey]: points.get(card.id) ?? 0 } : info] };
  });
  if (num === null) return { data };
  return { data, meta: pageMeta({ total, num, offset, rows: data.length, url }) };
}

function pageMeta({ total, num, offset, rows, url }) {
  const remaining = total - offset - rows;
  const meta = {
    generated: new Date().toISOString(),
    current_rows: rows,
    total_rows: total,
    rows_remaining: remaining,
    total_pages: Math.ceil(total / num),
    pages_remaining: Math.ceil(remaining / num),
  };
  if (remaining > 0) {
    const next = new URL(url);
    next.searchParams.set('offset', offset + num);
    meta.next_page = next.href;
    meta.next_page_offset = offset + num;
  }
  return meta;
}
