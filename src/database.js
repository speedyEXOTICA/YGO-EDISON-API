// Verbindet die YGOPRODeck-Daten mit den Edison-Angaben aus data/edison.json.
import { readFileSync } from 'node:fs';

export const edison = JSON.parse(readFileSync(new URL('../data/edison.json', import.meta.url), 'utf8'));

const edisonStatus = new Map(
  Object.entries(edison.banlist).flatMap(([status, cards]) => cards.map(({ id }) => [id, status])),
);

/** Setzt die reguläre ID und ergänzt ban_edison und das Format-Etikett. */
function decorate(card, ids, edisonPool) {
  const id = ids[card.name_en ?? card.name] ?? card.id;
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
  const translate = (list) => list.map((card) => decorate(card, ids, edisonPool));
  return { version, syncedAt, sets, archetypes, formats, points, translate, cards: translate(cards) };
}
