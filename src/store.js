// Hält den Datenbestand im Speicher und erneuert ihn alle zwei Tage.
import { buildDatabase } from './database.js';
import { loadSnapshot, loadTranslation, sync } from './upstream.js';

const MAX_AGE = 2 * 24 * 60 * 60 * 1000; // so lange cacht auch YGOPRODeck
const CHECK_INTERVAL = 60 * 60 * 1000;

export async function openStore(cacheDir) {
  let db;
  let translations = new Map();

  function use(snapshot) {
    db = buildDatabase(snapshot);
    translations = new Map();
  }

  async function refresh({ force = false } = {}) {
    if (!force && db && Date.now() - db.syncedAt < MAX_AGE) return;
    try {
      use(await sync(cacheDir));
      console.log(`Kartendaten erneuert: ${db.cards.length} Karten, Version ${db.version.database_version}.`);
    } catch (error) {
      if (!db) throw error;
      console.error('Aktualisierung fehlgeschlagen, der vorhandene Stand bleibt aktiv:', error.message);
    }
  }

  const existing = await loadSnapshot(cacheDir);
  if (existing) use(existing);
  await refresh();
  setInterval(() => refresh(), CHECK_INTERVAL).unref();

  return {
    refresh,
    database: () => db,
    async cards(language) {
      if (!language || language === 'en') return db.cards;
      if (!translations.has(language)) {
        const { translate, syncedAt } = db;
        const current = translations;
        const loading = loadTranslation(cacheDir, language, syncedAt)
          .then((translations) => translate(translations, language));
        current.set(language, loading);
        loading.catch(() => current.delete(language));
      }
      return translations.get(language);
    },
  };
}
