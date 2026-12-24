# Edison-API

Karten-API mit den Daten von [YGOPRODeck](https://ygoprodeck.com/api-guide/), in der **Edison** genauso
funktioniert wie **GOAT**. Pfade, Parameter und Antworten entsprechen YGOPRODeck v7. Bestehende Programme
brauchen nur eine andere Adresse.

## Starten

Node.js 20 oder neuer, keine weiteren Pakete:

```sh
npm start        # http://127.0.0.1:3000
npm test
npm run compare  # laufende API mit YGOPRODeck vergleichen
```

Beim ersten Start wird der gesamte Kartenbestand geladen und danach alle zwei Tage erneuert.
Ist YGOPRODeck nicht erreichbar, läuft die API mit dem letzten Stand weiter.

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `PORT`, `HOST` | `3000`, `127.0.0.1` | Adresse des Servers |
| `CACHE_DIR` | `./cache` | Ablage der Kartendaten |
| `PUBLIC_URL` | aus der Anfrage | Basis für `next_page`, nötig hinter einem Proxy |

## Edison

| Abfrage unter `/api/v7/cardinfo.php` | Ergebnis |
| --- | --- |
| `?format=edison` | alle im Edison-Format erlaubten Karten |
| `?banlist=edison` | Banliste März 2010, mit `banlist_info.ban_edison` |
| `?format=edison&type=Synchro Monster&sort=atk&sortorder=desc` | kombinierbar mit allen Filtern |
| `?format=edison&language=de` | deutsche Kartentexte |

`ban_edison` steht wie `ban_goat` bei jeder betroffenen Karte: `Forbidden`, `Limited` oder `Semi-Limited`.
Wie bei `format=goat` enthält `format=edison` auch die verbotenen Karten.

YGOPRODeck kennt `format=edison` undokumentiert, aber ohne Banliste und mit Lücken. `data/edison.json`
ergänzt 15 fehlende Karten (z. B. XX-Saber Gottoms, The Wicked Avatar) und entfernt Royal Knight of the
Ice Barrier, die es damals nur als Duel-Terminal-Karte gab. Die Quellen stehen in der Datei.
Nicht enthalten sind die Preiskarten der Weltmeisterschaften und Tyler the Great Warrior.

Die Kartentexte sind die heutigen, nicht die von 2010.

## Weitere Endpunkte

`randomcard.php`, `cardsets.php`, `cardsetsinfo.php?setcode=…`, `archetypes.php`, `checkDBVer.php`

## Abweichungen von YGOPRODeck

- Karten mit mehreren Artworks haben immer dieselbe `id`. YGOPRODeck wechselt sie je nach Abfrage.
- `atk`, `def` und `level` finden nur Karten, die diesen Wert auch ausgeben (dort auch Skill Cards mit 0).
- `sort=new` sortiert nach Erscheinungsdatum, `sort=type` funktioniert (dort Fehler 500).
- Selten genutzte Parameter wie `rarity` oder `startprice` fehlen und werden mit Status 400 gemeldet.

Bild-Adressen zeigen auf YGOPRODeck. Die Bilder dürfen dort laut Anleitung nicht direkt eingebunden
werden: einmal herunterladen und selbst ausliefern.

## Betrieb

Die API läuft auf dem VPS unter `/var/www/api` als Docker-Container (`docker-compose.yml`):

```sh
docker compose up -d                 # starten
docker compose restart               # nach Änderungen am Code
docker compose logs -f               # Protokoll
```

Der Container veröffentlicht keinen Port. Er hängt am Docker-Netz von duel-arena, das dafür existieren muss.
Der dortige Caddy leitet weiter und holt das Zertifikat. Dafür steht in `/opt/duel-arena/Caddyfile`:

```
api.speedy-tools.info {
	reverse_proxy edison-api:3010
}
```

Die Kartendaten liegen im Volume `edison-api_cache` und überstehen Neustarts und Updates.
