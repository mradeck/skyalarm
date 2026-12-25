# SkyAlarm Hybrid-Preview

[English](README.md) · [GPS-Preview mit Alarmtest öffnen](https://6b2dd74ea22d9a5b007dd1c7--skyalarm.netlify.app/)

Dieser Ordner enthält die mobile Vorschau getrennt von der regulären SkyAlarm-App. Die Karte kombiniert echte ADS-B-Daten mit zwei simulierten Remote-ID-Drohnen. **Nur Testdrohne 1 löst Warnungen aus.** Die Vorschau empfängt selbst keine Funksignale und eignet sich nicht für Entscheidungen zur Flugsicherheit.

## Ausprobieren

Tippe auf **GPS** und erlaube den Standortzugriff. Der Anflug startet an deinem Standort. Alternativ kannst du an einem voreingestellten Ort **Test starten** wählen. Lass den Tab im Vordergrund. **Test stoppen** beendet den Anflug. Ton und Vibration hängen von Browser und Gerät ab.

Drohne 1 startet in 700 m Entfernung. Bei 500 m beginnt die Warnung. Die Drohne dreht bei rund 160 m ab, ab 550 m erscheint die Entwarnung. Der Ablauf wiederholt sich jede Minute. Im GPS-Modus kreist Drohne 2 in 1,5 km Entfernung. Die Karte verwendet den Gerätestandort. Für ADS-B rundet die App die Koordinaten auf zwei Nachkommastellen. Kartenkacheln lädt sie beim ausgewählten Anbieter.

## Lokal starten

Führe in diesem Ordner mit Node.js ab Version 20 und npm diese Befehle aus.

```sh
npm ci
npm start
```

Öffne die [lokale Vorschau](http://127.0.0.1:8787/). Der Server ist nur auf diesem Computer erreichbar. Für GPS-Tests auf dem Handy eignet sich die HTTPS-Vorschau. Für `npm test` muss Google Chrome installiert sein oder `CHROME_PATH` auf eine Chromium-Programmdatei zeigen. Der mobile Browsertest simuliert GPS und ADS-B, blockiert externe Anfragen und prüft die Alarmphasen ohne Tonausgabe.

## Vorschau neu bauen

`npm run build` erstellt `dist/site` und `dist/functions`. Der Build kopiert die Vorschau auf beide HTML-Pfade, verwendet die gemeinsamen Icons, Koordinatenwerkzeuge, das Höhenraster und die ADS-B-Funktion aus dem Repository und integriert Leaflet 1.9.4 mit Lizenz. Der Build veröffentlicht nichts. Wegen der absoluten URLs braucht die Vorschau ein eigenes Stammverzeichnis. Die reguläre SkyAlarm-Startseite und ihre Deployment-Einstellungen bleiben getrennt.

Die Empfängerdateien basieren auf [SkyAlarm Receiver, Stand b740323](https://github.com/mradeck/skyalarm-receiver/tree/b740323/web) unter der [MIT-Lizenz](LICENSE-receiver.txt).
