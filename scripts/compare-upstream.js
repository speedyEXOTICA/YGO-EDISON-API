// Vergleicht die laufende eigene API mit YGOPRODeck: node scripts/compare-upstream.js [basis-url]
const own = `${process.argv[2] ?? 'http://127.0.0.1:3000'}/api/v7/cardinfo.php`;
const upstream = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
const queries = [
  'name=Dark Magician', 'fname=blue-eyes', 'id=46986421', 'konami_id=4041', 'desc=banish this',
  'type=Synchro Monster', 'race=dragon&attribute=dark', 'atk=2500&def=2100', 'atk=gte3500', 'level=gte11',
  'link=2', 'linkmarker=top,bottom', 'scale=4', 'cardset=Metal Raiders', 'archetype=Blue-Eyes',
  'banlist=tcg', 'banlist=ocg', 'banlist=goat', 'format=goat', 'format=ocg goat', 'format=speed duel',
  'format=tcg&type=Fusion Monster', 'format=ocg&race=fish', 'staple=yes', 'has_effect=false',
  'startdate=2010-01-01&enddate=2010-02-01', 'startdate=2010-01-01&enddate=2010-02-01&dateregion=ocg',
  'fname=Magier&language=de', 'format=edison', 'format=edison&language=de',
];

async function names(base, query) {
  const response = await fetch(`${base}?${new URLSearchParams(query)}`);
  const { data = [] } = await response.json();
  return new Set(data.map((card) => card.name));
}

for (const query of queries) {
  const [ours, theirs] = await Promise.all([names(own, `${query}&texts=current`), names(upstream, query)]);
  const extra = [...ours].filter((name) => !theirs.has(name));
  const missing = [...theirs].filter((name) => !ours.has(name));
  const same = extra.length === 0 && missing.length === 0;
  console.log(`${same ? '✓' : '≠'} ${query} (${ours.size})`);
  if (extra.length) console.log(`   nur hier: ${extra.join(', ')}`);
  if (missing.length) console.log(`   nur YGOPRODeck: ${missing.join(', ')}`);
}
