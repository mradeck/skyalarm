import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { previewServer } from './serve.mjs';

test('GPS, hybrid traffic and the simulated approach alarm on mobile', async t => {
  const requests = [];
  const server = previewServer(async ({ queryStringParameters }) => {
    requests.push(queryStringParameters);
    return {
      statusCode: 200, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'fixture', now: Date.now(), ac: [
        { hex: 'abcabc', flight: 'NEAR', lat: 52.5194, lon: 13.4084, seen_pos: 0, alt_baro: 20 },
      ] }),
    };
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({
    locale: 'de-DE', viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true,
    permissions: ['geolocation'], geolocation: { latitude: 52.519312, longitude: 13.408451, accuracy: 10 },
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // No map provider or live traffic network access is needed for this test.
  await page.route('**/*', route => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  await page.addInitScript(() => {
    window.vibrations = [];
    Object.defineProperty(navigator, 'vibrate', { value: pattern => {
      window.vibrations.push(pattern);
      return true;
    } });
  });

  await page.goto(origin);
  await page.waitForSelector('.demo-drone');
  assert.equal(await page.locator('#av-gps').getAttribute('aria-pressed'), 'false');
  await page.evaluate(() => {
    window.beeps = 0;
    window.avBeep = () => { window.beeps++; };
  });
  // Freeze the simulation clock at GPS activation, then sample the actual flight path.
  const start = Date.now();
  await page.clock.setFixedTime(start);
  await page.locator('#av-gps').tap();
  await page.waitForFunction(() => AV.lat === 52.519312 && AV.feedOK && AV.lastPlanes.some(a => a.hex === 'abcabc'));
  assert.deepEqual(requests.at(-1), { lat: '52.52', lon: '13.41', dist: '11' });
  assert.equal(await page.locator('.demo-drone').count(), 2);
  assert.equal(await page.locator('.real-adsb').count(), 1);
  assert.equal(await page.evaluate(() => AV.alarmOn), false);

  async function sample(seconds) {
    await page.clock.setFixedTime(start + seconds * 1000);
    return page.evaluate(() => {
      AV.station.begin();
      const drone = AV.lastPlanes.find(a => a.key === 'rid:demo0001');
      return {
        alarm: AV.alarmOn, frame: $('app-view').classList.contains('av-alarming'),
        banner: $('av-banner').textContent, info: $('approach').textContent,
        distance: drone && 1000 * avDist(AV.lat, AV.lon, drone.lat, drone.lon),
        beeps: window.beeps, vibrations: window.vibrations.length,
      };
    });
  }
  const drone = page.locator('#drone-radius');
  const aircraft = page.locator('#aircraft-radius');
  const circles = () => page.evaluate(() => {
    let droneM;
    AV.map.eachLayer(layer => {
      if (layer.options?.className === 'drone-boundary') droneM = layer.getRadius();
    });
    return [droneM, AV.radiusCirc.getRadius()];
  });
  assert.deepEqual(await circles(), [500, 2000]);
  await drone.selectOption('300');
  const outside = await sample(16);
  assert(!outside.alarm && outside.distance > 300 && outside.distance < 500);
  await aircraft.selectOption('4');
  assert.deepEqual(await circles(), [300, 4000]);
  assert.equal(await page.evaluate(() => AV.alarmOn), false);
  await drone.selectOption('500');
  assert.equal(await page.evaluate(() => AV.alarmOn), true);
  assert.deepEqual(await circles(), [500, 4000]);
  const near = await sample(16);
  assert(near.alarm && near.frame && near.distance < 500);
  assert.match(near.banner, /TESTALARM.*nähert/);
  assert.equal(near.beeps, 1);
  assert.equal(near.vibrations, 1);
  const turn = await sample(30);
  assert(turn.alarm && Math.abs(turn.distance - 160) < 2);
  assert.match(turn.banner, /dreht ab/);
  const clear = await sample(53);
  assert(!clear.alarm && !clear.frame && clear.distance > 550);
  assert.match(clear.info, /Entwarnung/);
  assert((await sample(76)).alarm);
  await page.locator('#test-switch').tap();
  assert(!(await sample(77)).alarm);
  await page.locator('#test-switch').tap();
  assert((await sample(93)).alarm);
  // Shrinking a radius during an alert applies immediately. The route keeps its phase.
  await drone.selectOption('200');
  assert.equal(await page.evaluate(() => AV.alarmOn), false);
  await page.locator('#av-radius').tap();
  assert.equal(await aircraft.inputValue(), '6');
  assert.deepEqual(await circles(), [200, 6000]);
  assert((await sample(104)).alarm);
  const leaving = await sample(112);
  assert(leaving.distance > 200 && leaving.distance < 250 && leaving.alarm);
  assert(!(await sample(116)).alarm);
  await drone.selectOption('600');
  assert((await sample(148)).alarm);
  await page.locator('#sims').tap();
  assert(!(await sample(149)).alarm);
  await page.locator('#av-gps').tap();
  assert.equal(await page.evaluate(() => AV.lat), 48.3538);
  assert.deepEqual(await circles(), [600, 6000]);
  await page.reload();
  await page.waitForSelector('.demo-drone');
  assert.equal(await drone.inputValue(), '600');
  assert.equal(await aircraft.inputValue(), '6');
  await page.locator('#av-gps').tap();
  await page.waitForFunction(() => AV.lat === 52.519312);
  assert.deepEqual(await circles(), [600, 6000]);
  assert.deepEqual(errors, []);
});
