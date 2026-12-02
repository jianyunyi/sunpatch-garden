import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';

// No browser driver dependency: use Chromium's public DevTools protocol directly.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'http://127.0.0.1:8080';
const debugOrigin = 'http://127.0.0.1:9223';
const profile = resolve(root, '.tmp', `browser-profile-${process.pid}`);
const browserPath = process.env.CHROMIUM_PATH || '/opt/meta-chromium/chrome';
const captureSubmissionShots = process.env.SUNPATCH_CAPTURE_SCREENSHOTS === '1';

async function until(check, description, timeout = 10000) {
  const deadline = Date.now() + timeout;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      lastError = error;
    }
    await pause(30);
  }
  throw new Error(`Timed out waiting for ${description}${lastError ? `: ${lastError.message}` : ''}`);
}

class CDP {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    this.listeners = new Map();
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        clearTimeout(pending.timeout);
        if (message.error) pending.reject(new Error(JSON.stringify(message.error)));
        else pending.resolve(message.result);
      } else {
        for (const listener of this.listeners.get(message.method) || []) listener(message.params);
      }
    });
  }

  static async open(url) {
    const socket = new WebSocket(url);
    await new Promise((resolveOpen, reject) => {
      socket.addEventListener('open', resolveOpen, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    return new CDP(socket);
  }

  on(method, listener) {
    const listeners = this.listeners.get(method) || [];
    listeners.push(listener);
    this.listeners.set(method, listeners);
  }

  send(method, params = {}) {
    const id = ++this.nextId;
    return new Promise((resolveCommand, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`DevTools timed out: ${method}`));
      }, 5000);
      this.pending.set(id, { resolve: resolveCommand, reject, timeout });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text + ': ' + (result.exceptionDetails.exception?.description || expression));
    return result.result.value;
  }

  async state() {
    return this.evaluate('window.sunpatch?.getState()');
  }

  async capture(name, { filename = null, format = 'png' } = {}) {
    // Advance actual game animation by an exact amount before photographing it.
    await this.evaluate('window.__sunpatchCaptureClock?.advance(250)');
    await this.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    const capture = await this.send('Page.captureScreenshot', { format, ...(format === 'jpeg' ? { quality: 92 } : {}) });
    const path = filename ? resolve(root, 'screenshots', filename) : resolve(root, '.tmp', `${name}-qa.${format}`);
    await writeFile(path, Buffer.from(capture.data, 'base64'));
  }

  async navigate(query = '') {
    const url = `${origin}/${query}`;
    await this.send('Page.navigate', { url });
    try {
      await until(async () => this.evaluate(`document.URL === ${JSON.stringify(url)} && document.readyState === "complete" && Boolean(window.sunpatch?.getState)`), 'the playable game', 3500);
    } catch (error) {
      const details = await this.evaluate('({url:document.URL,ready:document.readyState,title:document.title,sunpatch:typeof window.sunpatch,body:document.body?.innerText,html:document.documentElement.outerHTML.slice(0,1500)})');
      const capture = await this.send('Page.captureScreenshot', { format: 'png' });
      await writeFile(resolve(root, '.tmp', 'boot-failure.png'), Buffer.from(capture.data, 'base64'));
      throw new Error(`${error.message}\n${JSON.stringify(details)}`);
    }
    // A frame verifies that the drawing loop actually runs after module startup.
    await this.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    return this.state();
  }

  async click(x, y, modifiers = 0) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, modifiers });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1, modifiers });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1, modifiers });
  }

  async key(code) {
    const key = code === 'Space' ? ' ' : code.startsWith('Digit') ? code.slice(5) : code.slice(3).toLowerCase();
    const virtual = code === 'Space' ? 32 : key.toUpperCase().charCodeAt(0);
    const params = { code, key, windowsVirtualKeyCode: virtual, nativeVirtualKeyCode: virtual };
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
  }

  close() {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error('DevTools connection closed'));
    }
    this.pending.clear();
    this.socket.close();
  }
}

function child(command, args, env = {}) {
  const process = spawn(command, args, { cwd: root, env: { ...globalThis.process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  for (const stream of [process.stdout, process.stderr]) stream.on('data', data => { output = (output + data).slice(-5000); });
  process.on('error', error => { output += error.message; });
  return { process, output: () => output };
}

async function stop(process) {
  if (process.exitCode !== null || process.signalCode !== null) return;
  await new Promise(resolveStop => {
    const force = setTimeout(() => process.kill('SIGKILL'), 1500);
    process.once('exit', () => { clearTimeout(force); resolveStop(); });
    process.kill('SIGTERM');
  });
}

test('Sunpatch Garden works in a real browser with mouse and keyboard', { timeout: 60000 }, async (t) => {
  await mkdir(profile, { recursive: true });
  await Promise.all(['home', 'config', 'cache'].map(directory => mkdir(resolve(profile, directory), { recursive: true })));
  // This VM's Chromium requires an explicit GPU-origin policy. An empty allowlist
  // keeps WebGL disabled everywhere; Sunpatch uses Canvas 2D exclusively.
  const policy = 'hatch-webgl-allowed-domains-v1\n';
  const policyPath = resolve(profile, 'webgl-policy.txt');
  await writeFile(policyPath, policy);
  const policyHash = createHash('sha256').update(policy).digest('hex');
  const server = child(process.execPath, ['serve.ts']);
  const browser = child(browserPath, [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    '--no-default-browser-check', '--disable-background-networking', '--disable-component-update',
    '--disable-sync', '--disable-extensions', '--metrics-recording-only',
    `--hatch-webgl-allowed-domains-file=${policyPath}`, `--hatch-webgl-allowed-domains-sha256=${policyHash}`,
    '--remote-debugging-port=9223', `--user-data-dir=${profile}`, origin,
  ], { HOME: resolve(profile, 'home'), XDG_CONFIG_HOME: resolve(profile, 'config'), XDG_CACHE_HOME: resolve(profile, 'cache') });
  let cdp;
  const errors = [];
  const requests = [];
  try {
    await Promise.all([
      until(async () => (await fetch(origin)).ok, 'the local server').catch(error => { throw new Error(`${error.message}\n${server.output()}`); }),
      until(async () => (await fetch(`${debugOrigin}/json/version`)).ok, 'Chromium').catch(error => { throw new Error(`${error.message}\n${browser.output()}`); }),
    ]);
    const targets = await (await fetch(`${debugOrigin}/json/list`)).json();
    const target = targets.find(item => item.type === 'page' && item.url.startsWith(origin));
    assert.ok(target, 'Chromium opened the local application');
    cdp = await CDP.open(target.webSocketDebuggerUrl);
    cdp.on('Runtime.exceptionThrown', event => errors.push(event.exceptionDetails.exception?.description || event.exceptionDetails.text));
    cdp.on('Runtime.consoleAPICalled', event => {
      if (event.type === 'error') errors.push(event.args.map(argument => argument.value || argument.description).join(' '));
    });
    cdp.on('Network.requestWillBeSent', event => requests.push(event.request.url));
    // This VM's browser blocks direct loopback navigation. Bridge only this
    // exact test origin through the Node static server, preserving the real
    // HTML, modules, canvas renderer, DOM events, and in-memory game state.
    cdp.on('Fetch.requestPaused', event => {
      (async () => {
        assert.ok(event.request.url.startsWith(origin + '/'));
        const response = await fetch(event.request.url, { redirect: 'error' });
        const body = Buffer.from(await response.arrayBuffer()).toString('base64');
        await cdp.send('Fetch.fulfillRequest', {
          requestId: event.requestId,
          responseCode: response.status,
          responseHeaders: Array.from(response.headers, ([name, value]) => ({ name, value })),
          body,
        });
      })().catch(error => errors.push(`Local test bridge: ${error.message}`));
    });
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: `${origin}/*`, requestStage: 'Request' }] });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    await t.test('fresh game: plant, water, refill, buy, and finish a day', async () => {
      let state = await cdp.navigate();
      assert.equal(state.day, 1);
      assert.equal(state.seed, 7);
      assert.equal(state.coins, 30);
      assert.equal(state.beds.length, 24);
      assert.equal(state.seeds.pea, 4);
      assert.equal(state.seeds.cob, 2);
      assert.equal(state.overlay, null);
      assert.equal(state.beds.filter(bed => bed.crop).length, 0);

      await cdp.key('Digit2');
      await cdp.click(392, 335);
      state = await cdp.state();
      assert.equal(state.beds[0].crop, 'pea');
      assert.equal(state.seeds.pea, 3);
      assert.equal(state.selectedTool, 1);

      await cdp.key('Digit1');
      await cdp.click(392, 335);
      state = await cdp.state();
      assert.equal(state.beds[0].moisture, 3);
      assert.equal(state.water, 5);
      await cdp.key('KeyR');
      assert.equal((await cdp.state()).water, 6);
      await cdp.click(510, 335);
      assert.equal((await cdp.state()).water, 5);
      await cdp.click(1063, 668);
      assert.equal((await cdp.state()).water, 6);

      await cdp.click(359, 821);
      state = await cdp.state();
      assert.equal(state.seeds.pea, 4);
      assert.equal(state.coins, 28);
      await cdp.click(240, 790, 1); // CDP Alt modifier.
      state = await cdp.state();
      assert.equal(state.seeds.pea, 5);
      assert.equal(state.coins, 26);

      await cdp.key('Space');
      state = await cdp.state();
      assert.equal(state.overlay?.type, 'day');
      assert.equal(state.overlay.grew, 1);
      assert.equal(state.beds[0].growth, 1);
      assert.equal(state.overlay.tomorrow, state.weatherSequence[1]);
      await cdp.capture('summary');
      await cdp.key('Space');
      state = await cdp.state();
      assert.equal(state.day, 2);
      assert.equal(state.overlay, null);
      assert.equal(state.weather, state.weatherSequence[1]);
    });

    await t.test('four capture scenes show the cover, market, watering, and weather', async () => {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
      // Only capture documents receive a controlled clock. Native browser RAF,
      // real modules, canvas drawing, and mouse events still do all the work.
      const clockScript = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
          let captureTime = 1000;
          const nativeFrame = window.requestAnimationFrame.bind(window);
          Object.defineProperty(performance, 'now', { value: () => captureTime });
          window.requestAnimationFrame = callback => nativeFrame(() => callback(captureTime));
          Object.defineProperty(window, '__sunpatchCaptureClock', {
            value: Object.freeze({ advance: milliseconds => { captureTime += milliseconds; } }),
          });
        `,
      });
      try {
        for (const [scene, day, selectedTool] of [['cover', 9, 0], ['watering', 9, 0], ['weather', 10, 0], ['market', 12, 6]]) {
          const state = await cdp.navigate(`?seed=7&shot=${scene}`);
          assert.equal(state.day, day, scene);
          assert.equal(state.beds.length, 24, scene);
          assert.equal(state.beds.filter(bed => bed.crop).length, 24, scene);
          assert.equal(new Set(state.beds.map(bed => bed.crop)).size, 5, scene);
          assert.equal(state.selectedTool, selectedTool, scene);
          assert.equal(state.overlay, null, scene);
          assert.ok(Object.values(state.harvest).some(amount => amount > 0), scene);
          if (scene === 'cover') {
            assert.ok(Object.values(state.seeds).every(amount => amount > 0));
            const stages = state.beds.map(bed => {
              const days = { pea: 2, cob: 4, pepper: 5, melon: 6, root: 8 }[bed.crop];
              return bed.growth >= days ? 3 : bed.growth <= 0 ? 0 : bed.growth / days < 0.4 ? 1 : 2;
            });
            assert.ok(stages.filter(stage => stage === 3).length >= 10);
            assert.ok(stages.filter(stage => stage < 2).length <= 3);
            for (let row = 0; row < 4; row++) {
              assert.ok(stages.slice(row * 6, row * 6 + 6).includes(3));
              assert.ok(stages.slice(row * 6, row * 6 + 6).includes(2));
            }
            await cdp.capture(scene, captureSubmissionShots ? { filename: '1-cover.jpg', format: 'jpeg' } : {});
          } else if (scene === 'watering') {
            const bedIndex = 5;
            const x = (341 + (bedIndex % 6) * 118 + 51) * 8 / 9;
            const y = (300 + Math.floor(bedIndex / 6) * 87 + 36) * 8 / 9;
            assert.equal(state.beds[bedIndex].moisture, 0);
            await cdp.click(x, y);
            const watered = await cdp.state();
            assert.equal(watered.beds[bedIndex].moisture, 3);
            assert.ok(watered.particles.length > 0);
            assert.ok(Math.abs(watered.pointer.x - (341 + (bedIndex % 6) * 118 + 51)) < 1);
            await cdp.capture(scene, captureSubmissionShots ? { filename: '3-watering.jpg', format: 'jpeg' } : {});
          } else if (scene === 'weather') {
            assert.equal(state.weather, 'Rain');
            assert.ok(state.beds.every(bed => bed.moisture === 3));
            await cdp.capture(scene, captureSubmissionShots ? { filename: '4-weather.jpg', format: 'jpeg' } : {});
          } else {
            assert.ok(Object.values(state.harvest).every(amount => amount > 0));
            assert.ok(state.particles.length > 0, 'market scene opens with the sale sparkle effect');
            assert.equal(state.pointer.x, 1280);
            assert.equal(state.pointer.y, 540);
            await cdp.capture(scene, captureSubmissionShots ? { filename: '2-market.jpg', format: 'jpeg' } : {});
          }
        }
      } finally {
        await cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clockScript.identifier });
      }
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    });

    await t.test('ripe plants enter the basket and market sale pays its listed value', async () => {
      const initial = await cdp.navigate('?seed=7&shot=cover');
      const ripeIndex = initial.beds.findIndex(bed => bed.growth >= { pea: 2, cob: 4, pepper: 5, melon: 6, root: 8 }[bed.crop]);
      assert.ok(ripeIndex >= 0);
      const cropId = initial.beds[ripeIndex].crop;
      const x = 341 + (ripeIndex % 6) * 118 + 51;
      const y = 300 + Math.floor(ripeIndex / 6) * 87 + 36;
      await cdp.key('Digit7');
      await cdp.click(x, y);
      let state = await cdp.state();
      assert.equal(state.beds[ripeIndex].crop, null);
      assert.equal(state.harvest[cropId], initial.harvest[cropId] + 1);
      const prices = { pea: 5, cob: 14, pepper: 22, melon: 30, root: 48 };
      const value = Object.entries(state.harvest).reduce((sum, [id, amount]) => sum + amount * prices[id], 0);
      await cdp.key('KeyM');
      state = await cdp.state();
      assert.equal(state.coins, initial.coins + value);
      assert.ok(Object.values(state.harvest).every(amount => amount === 0));
    });

    await t.test('weather is seeded and the complete season can restart', async () => {
      const first = await cdp.navigate('?seed=42');
      const second = await cdp.navigate('?seed=42');
      assert.deepEqual(second.weatherSequence, first.weatherSequence);
      for (let day = 1; day <= 28; day += 1) {
        await cdp.key('Space');
        const state = await cdp.state();
        assert.equal(state.day, day);
        assert.equal(state.overlay?.type, day === 28 ? undefined : 'day');
        assert.equal(state.phase, day === 28 ? 'final-harvest' : 'growing');
        if (day < 28) await cdp.key('Space');
      }
      await cdp.key('Space');
      const ended = await cdp.state();
      assert.equal(ended.phase, 'complete');
      assert.equal(ended.overlay.type, 'season');
      assert.equal(ended.overlay.score, ended.coins);
      assert.ok(ended.overlay.rating.length > 0);
      await cdp.capture('season');
      await cdp.click(720, 640);
      const restarted = await cdp.state();
      assert.equal(restarted.day, 1);
      assert.equal(restarted.seed, 42);
      assert.equal(restarted.coins, 30);
      assert.equal(restarted.overlay, null);
      assert.ok(restarted.beds.every(bed => bed.crop === null));
      assert.deepEqual(restarted.weatherSequence, first.weatherSequence);
    });

    await t.test('letterboxing and high-density resizing preserve mouse coordinates', async () => {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 700, deviceScaleFactor: 2, mobile: false });
      await cdp.navigate();
      assert.deepEqual(await cdp.evaluate('({width:document.querySelector("canvas").width,height:document.querySelector("canvas").height})'), { width: 2000, height: 1400 });
      await cdp.key('Digit2');
      await cdp.click(392 * 1000 / 1440, 37.5 + 335 * 1000 / 1440);
      const state = await cdp.state();
      assert.equal(state.beds[0].crop, 'pea');
      assert.equal(state.seeds.pea, 3);
      await cdp.capture('compact');
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    });

    await t.test('no runtime errors or external game requests', () => {
      assert.deepEqual(errors, []);
      assert.ok(requests.length >= 10, 'the browser recorded module and document loads');
      assert.deepEqual(requests.filter(url => !url.startsWith(origin + '/') && !url.startsWith('data:') && url !== 'about:blank'), []);
    });
  } finally {
    if (cdp) cdp.close();
    await Promise.all([stop(browser.process), stop(server.process)]);
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});
