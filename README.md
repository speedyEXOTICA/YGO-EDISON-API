# Edison-API

[🇩🇪 Deutsch](#-deutsch) · [🇬🇧 English](#-english)

**https://api.edisonformat.app/api/v7/cardinfo.php?format=edison**

## 🇩🇪 Deutsch

Karten-API mit den Daten von [YGOPRODeck](https://ygoprodeck.com/api-guide/), in der **Edison** genauso
funktioniert wie **GOAT**, auf Deutsch und Englisch. Pfade, Parameter und Antworten entsprechen
YGOPRODeck v7. Bestehende Programme brauchen in der Regel nur eine andere Adresse.

### Edison

Alle Beispiele gehören hinter `/api/v7/cardinfo.php`.

| Abfrage | Ergebnis |
| --- | --- |
| `?format=edison` | alle Karten des Edison-Formats, wie bei GOAT auch die verbotenen |
| `?banlist=edison` | Banliste März 2010 |
| `?format=edison&type=Synchro Monster&sort=atk&sortorder=desc` | kombinierbar mit allen Filtern |

`banlist_info.ban_edison` steht wie `ban_goat` bei jeder betroffenen Karte: `Forbidden`, `Limited` oder
`Semi-Limited`.

YGOPRODeck kennt `format=edison` undokumentiert, aber ohne Banliste und mit Lücken. `data/edison.json`
ergänzt 15 fehlende Karten (z. B. XX-Saber Gottoms, The Wicked Avatar) und entfernt Royal Knight of the
Ice Barrier, die es damals nur als Duel-Terminal-Karte gab. Die Quellen stehen in der Datei. Nicht
enthalten sind die Preiskarten der Weltmeisterschaften und Tyler the Great Warrior.

### Kartentexte von 2010

Alle 3.676 Edison-Karten zeigen in `desc` den Text, der im April 2010 galt, auf Deutsch und Englisch.
Errata und Umformulierungen aus späteren Jahren sind also nicht enthalten. Der heutige Text steht in
`desc_current`, die Herkunft in `desc_source`. Mit `texts=current` kommen wie bei YGOPRODeck nur die
heutigen Texte. Karten außerhalb des Edison-Formats und die Sprachen `fr`, `it` und `pt` bleiben unverändert.

| `desc_source` | Bedeutung | Englisch | Deutsch |
| --- | --- | ---: | ---: |
| `print` | Aufdruck einer bis April 2010 erschienenen Karte | 2.424 | 92 |
| `wiki-2010` | bei Yugipedia bis Juni 2010 eingetragener Text | 1.252 | 929 |
| `older-wording` | später eingetragener Text in der alten Schreibweise vor 2011 | – | 2.004 |
| `adapted` | späterer offizieller Text, für diese API an Wortlaut und Wirkung von 2010 angepasst | – | 651 |

Die mit `adapted` markierten Texte geben die Regeln von 2010 wieder, sind aber kein Originalwortlaut.
Quellen sind [Yugipedia](https://yugipedia.com), [rulings.edisonformat.app](https://rulings.edisonformat.app/)
und die offiziellen deutschen Kartentexte. Alle Texte stehen in `data/texts-2010.json`.

### Sprache

Ohne `language` oder mit `language=en` antwortet die API auf Englisch, mit `language=de` auf Deutsch:

| Abfrage | Ergebnis |
| --- | --- |
| `?format=edison&language=de` | alle Edison-Karten mit deutschen Namen und Texten |
| `?language=de&name=Goyowächter` | Suche mit deutschem Namen |
| `?language=de&race=Hexer&attribute=Finsternis` | deutsche Begriffe für `type`, `race` und `attribute` |

```json
{
  "name": "Goyowächter",
  "name_en": "Goyo Guardian",
  "type": "Synchro Monster",
  "race": "Warrior",
  "attribute": "EARTH",
  "banlist_info": { "ban_edison": "Limited" },
  "labels": {
    "type": "Synchromonster",
    "typeline": ["Krieger", "Synchro", "Effekt"],
    "race": "Krieger",
    "attribute": "ERDE",
    "banlist_info": { "ban_edison": "Limitiert" }
  }
}
```

- Die gewohnten Felder bleiben englisch, damit Programme für YGOPRODeck weiter funktionieren. Die
  deutschen Begriffe stehen in `labels`.
- Fehlermeldungen kommen mit `language=de` auf Deutsch.
- Im Edison-Format haben alle Karten deutsche Namen und Texte. Vier Karten und eine Spielmarke, die bei
  YGOPRODeck auf Deutsch fehlen, stehen in `data/german.json`. Die Texte von Shiba-Krieger Taro und
  Zeremonie-Spielmarke sind eigene Übersetzungen, weil keine deutsche Fassung bekannt ist.
- Bei rund 3.000 neueren Karten hat YGOPRODeck keine deutsche Übersetzung. Sie fehlen nicht, sondern
  erscheinen auf Englisch. `untranslated` nennt die betroffenen Felder, zum Beispiel `["name", "desc"]`.
- Set-Namen und Archetypen gibt es nur auf Englisch.
- `fr`, `it` und `pt` funktionieren ebenfalls, aber ohne `labels` und eigene Fehlermeldungen.

### Endpunkte

| Pfad unter `/api/v7/` | Inhalt | `language` |
| --- | --- | --- |
| `cardinfo.php` | Karten suchen und filtern | ja |
| `randomcard.php` | eine zufällige Karte | ja |
| `cardsetsinfo.php?setcode=SDY-046` | Karte zu einer Set-Nummer | ja |
| `cardsets.php` | alle Sets | nein |
| `archetypes.php` | alle Archetypen | nein |
| `checkDBVer.php` | Stand der Datenbank | nein |

### Parameter von `cardinfo.php`

| Parameter | Bedeutung |
| --- | --- |
| `name`, `fname` | genauer Name (mehrere mit `\|`), Teil des Namens |
| `id`, `konami_id` | Passcode oder Konami-Nummer, mehrere mit Komma |
| `desc` | Teil des Kartentexts |
| `type`, `race`, `attribute` | Kartentyp, Monstertyp oder Zauber-/Fallenart, Attribut, mehrere mit Komma |
| `atk`, `def`, `level`, `link`, `scale` | Zahl, auch mit `lt`, `lte`, `gt`, `gte`, z. B. `atk=gte2500` |
| `linkmarker`, `cardset`, `archetype` | Linkmarker, Set-Name, Archetyp |
| `format` | `edison`, `goat`, `ocg goat`, `tcg`, `ocg`, `common charity`, `speed duel`, `master duel`, `duel links`, `genesys`, `genesys ocg` |
| `banlist` | `edison`, `goat`, `tcg`, `ocg` |
| `startdate`, `enddate`, `dateregion` | Erscheinungsdatum `JJJJ-MM-TT`, Region `tcg` oder `ocg` |
| `staple=yes`, `has_effect` | Staples, Karten mit oder ohne Effekt (`true`/`false`) |
| `misc=yes` | zusätzliche Angaben in `misc_info` |
| `sort`, `sortorder` | `name`, `atk`, `def`, `level`, `type`, `id`, `new`; `asc` oder `desc` |
| `num`, `offset` | Seitenweise abrufen, immer beide zusammen |
| `language` | `de`, `en`, `fr`, `it`, `pt` |
| `texts` | `2010` (Standard) oder `current` für die heutigen Kartentexte |

### Abweichungen von YGOPRODeck

- Edison-Karten zeigen den Text von 2010, siehe oben. `texts=current` schaltet das ab.
- Mit `language` kommen alle Karten zurück, nicht nur die übersetzten.
- Karten mit mehreren Artworks haben immer dieselbe `id`. YGOPRODeck wechselt sie je nach Abfrage.
- `atk`, `def` und `level` finden nur Karten, die diesen Wert auch ausgeben (dort auch Skill Cards mit 0).
- `sort=new` sortiert nach Erscheinungsdatum, `sort=type` funktioniert (dort Fehler 500).
- Selten genutzte Parameter wie `rarity` oder `startprice` fehlen und werden mit Status 400 gemeldet.

Bild-Adressen zeigen auf YGOPRODeck. Die Bilder dürfen dort laut Anleitung nicht direkt eingebunden
werden: einmal herunterladen und selbst ausliefern.

### Selbst starten

Node.js 20 oder neuer, keine weiteren Pakete:

```sh
npm start        # http://127.0.0.1:3000
npm test
npm run compare  # laufende API mit YGOPRODeck vergleichen
```

Beim ersten Start wird der gesamte Kartenbestand geladen und danach alle zwei Tage erneuert. Ist
YGOPRODeck nicht erreichbar, läuft die API mit dem letzten Stand weiter.

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `PORT`, `HOST` | `3000`, `127.0.0.1` | Adresse des Servers |
| `CACHE_DIR` | `./cache` | Ablage der Kartendaten |
| `PUBLIC_URL` | aus der Anfrage | Basis für `next_page`, nötig hinter einem Proxy |

### Betrieb

Die API läuft auf dem VPS unter `/var/www/api` als Docker-Container (`docker-compose.yml`):

```sh
docker compose up -d                 # starten
docker compose restart               # nach Änderungen am Code
docker compose logs -f               # Protokoll
docker kill -s HUP edison-api        # Kartendaten sofort erneuern, ohne Unterbrechung
```

Der Container veröffentlicht keinen Port. Er hängt am Docker-Netz von duel-arena, das dafür existieren
muss. Der dortige Caddy leitet weiter und holt das Zertifikat. Dafür steht in `/opt/duel-arena/Caddyfile`:

```
api.edisonformat.app, api.speedy-tools.info {
	reverse_proxy edison-api:3010
}
```

Die Kartendaten liegen im Volume `edison-api_cache` und überstehen Neustarts und Updates.

---

## 🇬🇧 English

Card API built on [YGOPRODeck](https://ygoprodeck.com/api-guide/) data in which **Edison** works just like
**GOAT**, in German and English. Paths, parameters and responses match YGOPRODeck v7, so existing programs
usually only need a different address.

### Edison

All examples go after `/api/v7/cardinfo.php`.

| Query | Result |
| --- | --- |
| `?format=edison` | every card in the Edison format, including the forbidden ones, as with GOAT |
| `?banlist=edison` | March 2010 forbidden and limited list |
| `?format=edison&type=Synchro Monster&sort=atk&sortorder=desc` | can be combined with every filter |

Like `ban_goat`, `banlist_info.ban_edison` is set on every affected card: `Forbidden`, `Limited` or
`Semi-Limited`.

YGOPRODeck has an undocumented `format=edison`, but without a banlist and with gaps. `data/edison.json`
adds 15 missing cards (e.g. XX-Saber Gottoms, The Wicked Avatar) and removes Royal Knight of the Ice
Barrier, which only existed as a Duel Terminal card back then. The file lists the sources. World
Championship prize cards and Tyler the Great Warrior are not included.

### Card texts from 2010

For all 3,676 Edison cards, `desc` contains the text that applied in April 2010, in German and English, without
later errata or rewording. The current text is in `desc_current` and the origin in `desc_source`. With
`texts=current` you only get the current texts, as with YGOPRODeck. Cards outside the Edison format and the
languages `fr`, `it` and `pt` are unchanged.

| `desc_source` | Meaning | English | German |
| --- | --- | ---: | ---: |
| `print` | printed on a card released by April 2010 | 2,424 | 92 |
| `wiki-2010` | text recorded on Yugipedia by June 2010 | 1,252 | 929 |
| `older-wording` | recorded later, in the old wording used before 2011 | – | 2,004 |
| `adapted` | later official text, adapted for this API to the wording and effect of 2010 | – | 651 |

Texts marked `adapted` reflect the 2010 rules but are not original wording. Sources are
[Yugipedia](https://yugipedia.com), [rulings.edisonformat.app](https://rulings.edisonformat.app/) and the
official German card texts. All texts are in `data/texts-2010.json`.

### Language

Without `language`, or with `language=en`, the API answers in English. With `language=de` it answers in German:

| Query | Result |
| --- | --- |
| `?format=edison&language=de` | every Edison card with German name and text |
| `?language=de&name=Goyowächter` | search by German name |
| `?language=de&race=Hexer&attribute=Finsternis` | German terms for `type`, `race` and `attribute` |

- The usual fields stay in English so that programs written for YGOPRODeck keep working. German terms are
  in `labels` and the English name is in `name_en`, see the [example above](#sprache).
- Error messages are in German with `language=de`.
- Every card in the Edison format has a German name and text. Four cards and one token that YGOPRODeck lacks
  in German are in `data/german.json`. The texts of Shiba-Warrior Taro and Ceremonial Token are our own
  translations because no German version is known.
- YGOPRODeck has no German translation for about 3,000 newer cards. They are not left out but returned in
  English. `untranslated` lists the affected fields, for example `["name", "desc"]`.
- Set names and archetypes are only available in English.
- `fr`, `it` and `pt` work as well, but without `labels` and translated error messages.

### Endpoints

| Path under `/api/v7/` | Content | `language` |
| --- | --- | --- |
| `cardinfo.php` | search and filter cards | yes |
| `randomcard.php` | one random card | yes |
| `cardsetsinfo.php?setcode=SDY-046` | card for a set number | yes |
| `cardsets.php` | all sets | no |
| `archetypes.php` | all archetypes | no |
| `checkDBVer.php` | database version | no |

### `cardinfo.php` parameters

| Parameter | Meaning |
| --- | --- |
| `name`, `fname` | exact name (several with `\|`), part of the name |
| `id`, `konami_id` | passcode or Konami number, several with commas |
| `desc` | part of the card text |
| `type`, `race`, `attribute` | card type, monster type or Spell/Trap kind, attribute, several with commas |
| `atk`, `def`, `level`, `link`, `scale` | number, also with `lt`, `lte`, `gt`, `gte`, e.g. `atk=gte2500` |
| `linkmarker`, `cardset`, `archetype` | link marker, set name, archetype |
| `format` | `edison`, `goat`, `ocg goat`, `tcg`, `ocg`, `common charity`, `speed duel`, `master duel`, `duel links`, `genesys`, `genesys ocg` |
| `banlist` | `edison`, `goat`, `tcg`, `ocg` |
| `startdate`, `enddate`, `dateregion` | release date `YYYY-MM-DD`, region `tcg` or `ocg` |
| `staple=yes`, `has_effect` | staples, cards with or without an effect (`true`/`false`) |
| `misc=yes` | additional details in `misc_info` |
| `sort`, `sortorder` | `name`, `atk`, `def`, `level`, `type`, `id`, `new`; `asc` or `desc` |
| `num`, `offset` | paging, always both together |
| `language` | `de`, `en`, `fr`, `it`, `pt` |
| `texts` | `2010` (default) or `current` for the current card texts |

### Differences from YGOPRODeck

- Edison cards show the text from 2010, see above. `texts=current` turns this off.
- With `language`, all cards are returned, not only the translated ones.
- Cards with several artworks always have the same `id`. YGOPRODeck changes it depending on the query.
- `atk`, `def` and `level` only match cards that actually show the value (there also Skill Cards with 0).
- `sort=new` sorts by release date, and `sort=type` works (error 500 there).
- Rarely used parameters such as `rarity` or `startprice` are missing and answered with status 400.

Image addresses point to YGOPRODeck. Its guide does not allow embedding them directly: download the images
once and serve them yourself.

### Running it yourself

Node.js 20 or newer, no other packages:

```sh
npm start        # http://127.0.0.1:3000
npm test
npm run compare  # compare the running API with YGOPRODeck
```

The first start downloads the whole card database, which is then refreshed every two days. If YGOPRODeck
is unreachable, the API keeps running on the last download.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT`, `HOST` | `3000`, `127.0.0.1` | server address |
| `CACHE_DIR` | `./cache` | where card data is stored |
| `PUBLIC_URL` | from the request | base for `next_page`, needed behind a proxy |

### Deployment

The API runs on the VPS in `/var/www/api` as a Docker container (`docker-compose.yml`). The container
publishes no port. It joins the Docker network of duel-arena, whose Caddy forwards requests and handles the
certificate; the commands and the Caddy block are [above](#betrieb). Card data is kept in the volume
`edison-api_cache` and survives restarts and updates.
