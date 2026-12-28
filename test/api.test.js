import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { buildDatabase, edison } from '../src/database.js';

function card(id, name, extra = {}) {
  const { formats = ['TCG'], misc = {}, images = [id], ...rest } = extra;
  return {
    id, name, type: 'Effect Monster', frameType: 'effect', desc: `${name} text`, race: 'Warrior',
    card_images: images.map((image) => ({ id: image })),
    card_prices: [], misc_info: [{ formats, has_effect: 1, ...misc }], ...rest,
  };
}

const goyo = 7391448;
const gottoms = 52352005;
const royalKnight = 66661678;
const cards = [
  card(1, 'Alpha', { atk: 1000, level: 4, formats: ['TCG', 'Edison'], misc: { tcg_date: '2002-03-08' } }),
  // Wie bei YGOPRODeck: mit misc=yes erscheint hier die ID eines Alternativ-Artworks.
  card(22, 'Béta', { atk: 2500, level: 7, images: [22, 5, 20], formats: ['TCG', 'Edison'], misc: { tcg_date: '2010-01-01' } }),
  card(goyo, 'Goyo Guardian', { atk: 2800, level: 6, formats: ['TCG', 'Edison'], banlist_info: { ban_ocg: 'Limited' } }),
  card(royalKnight, 'Royal Knight of the Ice Barrier', { formats: ['TCG', 'Edison'] }),
  card(gottoms, 'XX-Saber Gottoms', { atk: 3100 }),
  card(90, 'Zeta Spell', { type: 'Spell Card', race: 'Quick-Play', card_sets: [null, {}, { set_name: 'Set', set_code: 'SET-001', set_rarity: 'Common', set_price: '1' }] }),
];
const names = cards.map(({ name }) => name);
const db = buildDatabase({
  version: { database_version: '1' }, syncedAt: 0, cards, sets: [], archetypes: [],
  ids: Object.fromEntries(cards.map(({ name, id }) => [name, name === 'Béta' ? 20 : id])),
  formats: { tcg: names, edison: names.slice(0, 4), genesys: names },
  points: { genesys: [['Goyo Guardian', 7]] },
});
const inFrench = db.translate([{ ...cards[2], name: 'Gardien Goyo', desc: 'Texte français' }], 'fr');
const inGerman = db.translate([{ ...cards[2], name: 'Goyowächter', desc: 'Deutscher Text' }], 'de');
const server = createApp({ database: () => db, cards: async (language) => ({ de: inGerman, fr: inFrench }[language] ?? db.cards) });
let base;

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function get(query, endpoint = 'cardinfo.php') {
  const response = await fetch(`${base}/api/v7/${endpoint}${query}`);
  return { status: response.status, body: await response.json() };
}
const found = async (query) => (await get(query)).body.data.map(({ name }) => name);

test('format=edison berücksichtigt die Korrekturen am Kartenpool', async () => {
  assert.deepEqual(await found('?format=edison'), ['Alpha', 'Béta', 'Goyo Guardian', 'XX-Saber Gottoms']);
  const { body } = await get('?name=XX-Saber Gottoms|Royal Knight of the Ice Barrier&misc=yes');
  assert.deepEqual(body.data.map((item) => item.misc_info[0].formats), [['TCG'], ['TCG', 'Edison']]);
});

test('banlist=edison funktioniert wie banlist=goat', async () => {
  const { body } = await get('?banlist=Edison');
  assert.deepEqual(body.data.map(({ id }) => id), [goyo]);
  assert.deepEqual(body.data[0].banlist_info, { ban_ocg: 'Limited', ban_edison: 'Limited' });
});

test('language=de liefert alle Karten mit deutschen Texten und Begriffen', async () => {
  const { body } = await get('?language=de&format=edison');
  assert.deepEqual(body.data.map(({ name }) => name), ['Alpha', 'Béta', 'Goyowächter', 'XX-Saber Gottoms']);
  const [alpha, , goyoGuardian] = body.data;
  assert.equal(goyoGuardian.name_en, 'Goyo Guardian');
  assert.equal(goyoGuardian.race, 'Warrior');
  assert.deepEqual(goyoGuardian.labels, {
    type: 'Effektmonster', race: 'Krieger', banlist_info: { ban_ocg: 'Limitiert', ban_edison: 'Limitiert' },
  });
  assert.equal('untranslated' in goyoGuardian, false);
  assert.deepEqual(alpha.untranslated, ['name', 'desc']);
});

test('language=de versteht deutsche Suchbegriffe und meldet Fehler auf Deutsch', async () => {
  assert.deepEqual(await found('?language=de&type=Zauberkarte&race=Schnell'), ['Zeta Spell']);
  assert.deepEqual(await found('?language=de&type=Spell Card&race=Quick-Play'), ['Zeta Spell']);
  assert.equal((await get('?race=Krieger')).status, 400);
  assert.match((await get('?language=de&name=none')).body.error, /keine Karte gefunden/);
  assert.match((await get('?language=en&name=none')).body.error, /No card matching/);
});

test('Edison-Karten zeigen den Text von 2010 und behalten den heutigen', async () => {
  const [english] = (await get(`?id=${goyo}`)).body.data;
  assert.match(english.desc, /destroys an opponent's monster by battle/);
  assert.equal(english.desc_current, 'Goyo Guardian text');
  assert.ok(english.desc_source);
  const [germanCard] = (await get(`?id=${goyo}&language=de`)).body.data;
  assert.match(germanCard.desc, /Monster/);
  assert.equal(germanCard.desc_current, 'Deutscher Text');
  // Karten ohne Fassung von 2010 und andere Sprachen bleiben, wie sie sind.
  assert.equal('desc_current' in (await get('?id=90')).body.data[0], false);
  const [french] = (await get(`?id=${goyo}&language=fr`)).body.data;
  assert.equal(french.desc, 'Texte français');
  assert.equal('desc_current' in french, false);
});

test('texts=current liefert die heutigen Texte, desc durchsucht die angezeigten', async () => {
  const [english] = (await get(`?id=${goyo}&texts=current`)).body.data;
  assert.equal(english.desc, 'Goyo Guardian text');
  assert.equal('desc_current' in english || 'desc_source' in english, false);
  assert.equal((await get(`?id=${goyo}&texts=current&language=de`)).body.data[0].desc, 'Deutscher Text');
  assert.deepEqual(await found('?desc=Goyo Guardian text&texts=current'), ['Goyo Guardian']);
  assert.equal((await get('?desc=Goyo Guardian text')).status, 400);
  assert.equal((await get('?texts=2009')).status, 400);
});

test('zu jeder Karte liegen beide Sprachen auf dem Stand von 2010 vor', () => {
  const texts = JSON.parse(readFileSync(new URL('../data/texts-2010.json', import.meta.url), 'utf8'));
  const sources = new Set(['print', 'wiki-2010', 'older-wording', 'adapted']);
  assert.equal(Object.keys(texts.en).length, 3676);
  assert.deepEqual(Object.keys(texts.de), Object.keys(texts.en));
  for (const [source, text] of [...Object.values(texts.en), ...Object.values(texts.de)]) {
    assert.ok(sources.has(source) && text.trim());
  }
});

test('Karten mit mehreren Artworks haben überall die reguläre ID', async () => {
  const { body } = await get('?id=5,22');
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].id, 20);
  assert.equal(body.data[0].card_images[0].id, 20);
});

test('Teilübersetzungen kennzeichnen nur die fehlenden Felder', () => {
  const { desc, ...source } = cards[0];
  const [alpha] = db.translate([{ ...source, name: 'Alpha Deutsch' }], 'de')
    .filter((card) => card.id === 1);
  assert.equal(alpha.name, 'Alpha Deutsch');
  assert.deepEqual(alpha.untranslated, ['desc']);
});

test('fehlende Übersetzungen kennzeichnen auch optionale Kartentexte', () => {
  const translationDb = buildDatabase({
    version: db.version, syncedAt: 0,
    cards: [{ ...cards[0], pend_desc: 'Pendulum text', monster_desc: 'Monster text' }],
    sets: [], archetypes: [], ids: { Alpha: 1 },
    formats: { tcg: ['Alpha'], edison: ['Alpha'], genesys: ['Alpha'] }, points: {},
  });
  const [alpha] = translationDb.translate([], 'de');
  assert.deepEqual(alpha.untranslated, ['name', 'desc', 'pend_desc', 'monster_desc']);
});

test('Filter lassen sich kombinieren', async () => {
  assert.deepEqual(await found('?atk=gte2500&level=lt7'), ['Goyo Guardian']);
  assert.deepEqual(await found('?fname=beta'), ['Béta']);
  assert.deepEqual(await found('?race=quick-play'), ['Zeta Spell']);
  assert.deepEqual(await found('?cardset=Set'), ['Zeta Spell']);
  assert.deepEqual(await found('?startdate=2005-01-01'), ['Béta']);
  assert.deepEqual(await found('?startdate=0001-01-01&enddate=9999-12-31'), ['Alpha', 'Béta']);
  assert.deepEqual(await found('?startdate=2010-01-01'), ['Béta']);
  assert.deepEqual(await found('?enddate=2010-01-01'), ['Alpha', 'Béta']);
  assert.deepEqual(await found('?format=edison&sort=atk&sortorder=desc&num=1&offset=0'), ['XX-Saber Gottoms']);
});

test('misc_info erscheint nur mit misc=yes, Genesys-Punkte nur im Genesys-Format', async () => {
  assert.equal('misc_info' in (await get('?name=Alpha')).body.data[0], false);
  assert.equal((await get('?id=7391448&misc=yes&format=genesys')).body.data[0].misc_info[0].genesys_points, 7);
  assert.equal('genesys_points' in (await get('?id=7391448&misc=yes')).body.data[0].misc_info[0], false);
});

test('Seiten verweisen auf die nächste, bis keine mehr folgt', async () => {
  const { body } = await get('?format=edison&num=3&offset=0');
  assert.equal(body.meta.total_rows, 4);
  assert.equal(body.meta.total_pages, 2);
  const next = await (await fetch(body.meta.next_page)).json();
  assert.equal(next.data.length, 1);
  assert.equal('next_page' in next.meta, false);
});

test('next_page verwendet nicht den vom Client gelieferten Host-Header', async () => {
  const response = await fetch(`${base}/api/v7/cardinfo.php?format=edison&num=3&offset=0`, {
    headers: { host: 'attacker.example' },
  });
  const body = await response.json();
  assert.equal(new URL(body.meta.next_page).host, `127.0.0.1:${server.address().port}`);
});

test('ungültige Anfragen ergeben Status 400 mit Meldung', async () => {
  for (const query of ['?format=bogus', '?foo=1', '?num=3', '?num=0&offset=0', '?atk=abc', '?name=none', '?language=xx', '?startdate=gestern', '?startdate=0000-01-01', '?startdate=2023-02-29', '?startdate=2023-02-31', '?startdate=2024-02-30']) {
    const { status, body } = await get(query);
    assert.equal(status, 400, query);
    assert.ok(body.error, query);
  }
  assert.equal((await get('', 'unknown.php')).status, 404);
  assert.equal((await get('', 'constructor')).status, 404);
});

test('die übrigen Endpunkte antworten', async () => {
  assert.equal((await get('', 'randomcard.php')).body.data.length, 1);
  assert.equal((await get('?setcode=set-001', 'cardsetsinfo.php')).body.name, 'Zeta Spell');
  assert.equal((await get('?setcode=missing', 'cardsetsinfo.php')).status, 400);
  assert.equal((await get('?language=de', 'randomcard.php')).body.data[0].labels.type.length > 0, true);
  assert.equal((await get('?setcode=set-001', 'cardsets.php')).status, 400);
  assert.deepEqual((await get('', 'checkDBVer.php')).body, [{ database_version: '1' }]);
});

test('die Edison-Banliste hat 43/70/19 Einträge ohne Dopplungen', () => {
  const lists = Object.values(edison.banlist);
  assert.deepEqual(lists.map((list) => list.length), [43, 70, 19]);
  assert.equal(new Set(lists.flat().map(({ id }) => id)).size, 132);
});
