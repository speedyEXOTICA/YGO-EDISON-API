// Zugriff auf YGOPRODeck. Alles wird lokal gespeichert, damit pro Aktualisierung
// nur eine Handvoll Anfragen anfallen (Limit dort: 20 pro Sekunde).
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://db.ygoprodeck.com/api/v7';
export const FORMATS = [
  'tcg', 'ocg', 'goat', 'ocg goat', 'edison', 'common charity',
  'speed duel', 'master duel', 'duel links', 'genesys', 'genesys ocg',
];
export const LANGUAGES = { fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese' };

async function get(endpoint, params = {}) {
  const url = `${BASE}/${endpoint}?${new URLSearchParams(params)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`YGOPRODeck: HTTP ${response.status} für ${url}`);
  return response.json();
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify(value));
  await rename(temporary, file);
}

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

/** Lädt den ganzen Bestand neu und speichert ihn als snapshot.json. */
export async function sync(cacheDir) {
  const [[version], { data: cards }, { data: plain }, sets, archetypes] = await Promise.all([
    get('checkDBVer.php'),
    get('cardinfo.php', { misc: 'yes' }),
    get('cardinfo.php'),
    get('cardsets.php'),
    get('archetypes.php'),
  ]);
  // Karten mit mehreren Artworks kommen je nach Abfrage mit einer anderen ID zurück.
  // Der englische Name ist eindeutig, die reguläre ID steht in der Abfrage ohne misc.
  const ids = Object.fromEntries(plain.map((card) => [card.name, card.id]));
  const formats = {};
  const points = {};
  for (const format of FORMATS) {
    const genesys = format.startsWith('genesys');
    const { data } = await get('cardinfo.php', genesys ? { format, misc: 'yes' } : { format });
    formats[format] = data.map((card) => card.name);
    if (genesys) {
      const key = format === 'genesys' ? 'genesys_points' : 'genesys_ocg_points';
      points[format] = data.map((card) => [card.name, card.misc_info[0][key]]);
    }
  }
  const snapshot = { version, syncedAt: Date.now(), cards, ids, sets, archetypes, formats, points };
  await writeJson(path.join(cacheDir, 'snapshot.json'), snapshot);
  return snapshot;
}

export const loadSnapshot = (cacheDir) => readJson(path.join(cacheDir, 'snapshot.json'));

/** Übersetzte Karten, je Stand des Bestands einmal geladen. */
export async function loadTranslation(cacheDir, language, syncedAt) {
  const file = path.join(cacheDir, `cards.${language}.json`);
  const existing = await readJson(file);
  if (existing?.syncedAt === syncedAt) return existing.cards;
  try {
    const { data: cards } = await get('cardinfo.php', { language, misc: 'yes' });
    await writeJson(file, { syncedAt, cards });
    return cards;
  } catch (error) {
    if (existing) return existing.cards;
    throw error;
  }
}
