# SkyAlarm hybrid preview

[Deutsch](README.de.md) · [Open the GPS alarm preview](https://6b2dda50cd8e93e31ed139b6--skyalarm.netlify.app/)

This directory reproduces the mobile preview separately from the main SkyAlarm app. It combines live ADS-B traffic with two simulated Remote ID drones. **Only simulated drone 1 triggers alerts.** The preview does not receive radio signals and is unsuitable for flight safety decisions.

## Try it

Tap **GPS** and grant location access to start the approach at your position. Alternatively, tap **Start test** at a preset location. Keep the tab visible. Use **Stop test** to cancel. Audio and vibration depend on browser and device settings.

Choose **Drones** (200–600 m in 50 m steps, default 500 m) and **Aircraft** (2, 4 or 6 km) separately. The browser remembers each selection. The solid amber circle shows the drone threshold and turns red during an alert. The dashed red circle shows the aircraft radius. Live aircraft do not trigger test alerts.

Drone 1 approaches from 700 m and turns at about 160 m. The inbound alert starts at the selected drone radius and clears once the drone moves 50 m beyond it. The cycle repeats every minute. With GPS enabled, drone 2 circles at 1.5 km. The map uses the device location. ADS-B requests use coordinates rounded to two decimal places. Live map tiles are loaded from the selected provider.

## Run locally

From this directory with Node.js 20+ and npm, run

```sh
npm ci
npm start
```

Open [the local preview](http://127.0.0.1:8787/). The server binds to loopback. Use the HTTPS preview for phone GPS tests. Run `npm test` with Google Chrome installed or set `CHROME_PATH` to a Chromium executable. The mobile browser test uses simulated GPS and ADS-B, blocks external requests and checks alarm transitions without playing sound.

## Rebuild

`npm run build` assembles `dist/site` and `dist/functions`. It copies the preview entry point to both HTML paths, uses the shared icons, coordinate tools, elevation grid and ADS-B function from the repository, and bundles Leaflet 1.9.4 with its license. It does not publish anything. Use the preview as its own site root, since the app uses absolute URLs. The standard SkyAlarm entry point and deployment settings remain separate.

Receiver files are adapted from [SkyAlarm Receiver at b740323](https://github.com/mradeck/skyalarm-receiver/tree/b740323/web) under the [MIT license](LICENSE-receiver.txt).
