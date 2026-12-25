// Assemble only the files served by the GPS alarm preview. The main app is untouched.
import { copyFile, cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
process.chdir(here);
const site = 'dist/site';
const leaflet = 'node_modules/leaflet';
await rm('dist', { recursive: true, force: true });
await mkdir('dist/functions', { recursive: true });
await cp('src', site, { recursive: true });
await copyFile(site + '/skyalarm.html', site + '/index.html');
for (const name of ['coordinate-tools.js', 'data/gcg2016v2023-cm.i16', 'icon-192x192.png', 'icon-512x512.png']) {
  await cp('../' + name, site + '/' + name);
}
for (const name of ['leaflet.css', 'leaflet.js', 'images']) {
  await cp(leaflet + '/dist/' + name, site + '/' + name, { recursive: true });
}
await copyFile(leaflet + '/LICENSE', site + '/leaflet-LICENSE.txt');
await copyFile('../netlify/functions/adsb.js', 'dist/functions/adsb.js');
