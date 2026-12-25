# SkyAlarm hybrid preview

[Deutsch](README.de.md) · [Open the GPS alarm preview](https://6b2dd74ea22d9a5b007dd1c7--skyalarm.netlify.app/)

This directory reproduces the mobile preview separately from the main SkyAlarm app. It combines live ADS-B traffic with two simulated Remote ID drones. **Only simulated drone 1 triggers alerts.** The preview does not receive radio signals and is unsuitable for flight safety decisions.

## Try it

Tap **GPS** and grant location access to start the approach at your position. Alternatively, tap **Start test** at a preset location. Keep the tab visible. Use **Stop test** to cancel. Audio and vibration depend on browser and device settings.

Drone 1 approaches from 700 m, triggers a warning at 500 m, turns at about 160 m and clears the alert beyond 550 m. The cycle repeats every minute. With GPS enabled, drone 2 circles at 1.5 km. The map uses the device location. ADS-B requests use coordinates rounded to two decimal places. Live map tiles are loaded from the selected provider.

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
