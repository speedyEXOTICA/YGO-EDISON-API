// Verbindet die YGOPRODeck-Daten mit den eigenen Angaben aus data/: Edison, Texte von 2010 und deutsche Begriffe.
import { readFileSync } from 'node:fs';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
export const edison = read('edison.json');
export const german = read('german.json');
const texts2010 = read('texts-2010.json');

const edisonStatus = new Map(
  Object.entries(edison.banlist).flatMap(([status, cards]) => cards.map(({ id }) => [id, status])),
);

/** Zeigt den Kartentext von 2010, der heutige bleibt in `desc_current`. */
function withText2010(card, language) {
  const [source, text] = texts2010[language][card.id] ?? [];
  if (!text) return card;
  return { ...card, desc: text, desc_current: card.desc, desc_source: source };
}

/** Gegenstück dazu für `texts=current`: nur die heutigen Texte, wie bei YGOPRODeck. */
export function withCurrentText(card) {
  if (card.desc_current === undefined) return card;
  const { desc_current: desc, desc_source, ...rest } = card;
  return { ...rest, desc };
}

/** Setzt die reguläre ID und ergänzt ban_edison und das Format-Etikett. */
function decorate(card, ids, edisonPool) {
  const id = ids[card.name] ?? card.id;
  const images = [...card.card_images].sort((a, b) => (b.id === id) - (a.id === id));
  const result = { ...card, id, card_images: images };

  const status = edisonStatus.get(id);
  if (status) result.banlist_info = { ...card.banlist_info, ban_edison: status };

  const [misc] = card.misc_info;
  const formats = misc.formats.filter((format) => format !== 'Edison');
  if (edisonPool.has(id)) formats.push('Edison');
  result.misc_info = [{ ...misc, formats }];
  return result;
}

/** Deutsche Begriffe zu den englischen Feldern, die aus Gründen der Kompatibilität bleiben. */
function germanLabels({ type, typeline, race, attribute, banlist_info: banlist }) {
  const { terms } = german;
  const labels = { type: terms.type[type] ?? type };
  if (typeline) labels.typeline = typeline.map((term) => terms.ability[term] ?? terms.race[term] ?? term);
  if (race) labels.race = terms.race[race] ?? race;
  if (terms.attribute[attribute]) labels.attribute = terms.attribute[attribute];
  if (banlist) {
    labels.banlist_info = Object.fromEntries(
      Object.entries(banlist).map(([list, status]) => [list, terms.banlist[status] ?? status]),
    );
  }
  return labels;
}

/**
 * Legt übersetzte Texte über den vollständigen englischen Bestand. Was noch englisch ist,
 * steht in `untranslated`, damit keine Karte fehlt.
 */
function translateCards(cards, translations, language, edisonPool) {
  const byImage = new Map(translations.flatMap((card) => card.card_images.map(({ id }) => [id, card])));
  const own = new Map(language === 'de' ? german.cards.map((card) => [card.id, card]) : []);
  const translated = cards.map((card) => {
    const source = byImage.get(card.id) ?? card.card_images.map(({ id }) => byImage.get(id)).find(Boolean) ?? own.get(card.id);
    const result = { ...card, name_en: card.name };
    const untranslated = [];
    if (source) {
      for (const field of ['name', 'desc', 'pend_desc', 'monster_desc']) {
        if (source[field] && source[field] !== card[field]) result[field] = source[field];
        else if (card[field] && !source[field]) untranslated.push(field);
        else if (card[field] && source[field] === card[field]) untranslated.push(field);
      }
    }
    if (!source) {
      for (const field of ['name', 'desc', 'pend_desc', 'monster_desc']) {
        if (card[field]) untranslated.push(field);
      }
    }
    if (language === 'de') result.labels = germanLabels(card);
    if (untranslated.length) result.untranslated = [...new Set(untranslated)];
    return language === 'de' && edisonPool.has(card.id) ? withText2010(result, 'de') : result;
  });
  const { compare } = new Intl.Collator(language);
  return translated.sort((a, b) => compare(a.name, b.name));
}

export function buildDatabase({ ids, version, syncedAt, sets, archetypes, cards, ...snapshot }) {
  const formats = new Map(
    Object.entries(snapshot.formats).map(([format, names]) => [format, new Set(names.map((name) => ids[name]))]),
  );
  const edisonPool = formats.get('edison');
  for (const { id } of edison.pool.add) edisonPool.add(id);
  for (const { id } of edison.pool.remove) edisonPool.delete(id);

  const points = new Map(
    Object.entries(snapshot.points).map(([format, entries]) => [
      format,
      new Map(entries.map(([name, value]) => [ids[name], value])),
    ]),
  );
  const decorated = cards.map((card) => decorate(card, ids, edisonPool));
  return {
    version, syncedAt, sets, archetypes, formats, points,
    cards: decorated.map((card) => (edisonPool.has(card.id) ? withText2010(card, 'en') : card)),
    translate: (translations, language) => translateCards(decorated, translations, language, edisonPool),
  };
}
