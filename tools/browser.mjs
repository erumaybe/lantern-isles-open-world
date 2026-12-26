// Starts serve.ts and headless Chrome (with a throwaway profile in .chrome-*/) and gives a page to drive over the DevTools
// protocol. Node 22 standard library only.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export async function openBrowser(port = 8080) {
  const profile = `${root}.chrome-${process.pid}`;
  mkdirSync(profile, { recursive: true });
  const server = spawn(process.execPath, [`${root}serve.ts`, '--port', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
  const serving = new Promise((done, fail) => {
    server.stdout.once('data', done);
    server.once('exit', () => fail(new Error('serve.ts stopped: is the port taken, or this Node built without TypeScript?')));
  });
  serving.catch(() => {});
  const chrome = spawn(process.env.CHROME ?? 'google-chrome', [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,720', '--hide-scrollbars',
    ...(process.env.CHROME_GL ?? '--use-angle=gl-egl --ignore-gpu-blocklist').split(' '), // the machine's own GPU; without one: '--use-angle=swiftshader --enable-unsafe-swiftshader'
    '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-sync', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  async function close() {
    server.kill();
    const gone = new Promise((done) => chrome.once('exit', done));
    chrome.kill();
    await Promise.race([gone, wait(3000)]);
    // Chrome's helpers may still be writing for a moment after it exits.
    for (let i = 0; i < 20; i++) {
      try {
        rmSync(profile, { recursive: true, force: true });
        return;
      } catch {
        await wait(200);
      }
    }
    console.error(`could not remove ${profile}`);
  }
  try {
    await serving;
    const debugPort = await new Promise((done, fail) => {
      let text = '';
      chrome.stderr.on('data', (d) => {
        text += d;
        const found = /ws:\/\/[^:]+:(\d+)\//.exec(text);
        if (found) done(found[1]);
      });
      chrome.on('exit', () => fail(new Error(`Chrome did not start: ${text}`)));
      chrome.on('error', fail);
    });
    const [tab] = (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).filter((t) => t.type === 'page');
    const socket = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((done) => socket.addEventListener('open', done, { once: true }));
    const waiting = new Map();
    const problems = [];
    const requests = [];
    let id = 0;
    socket.addEventListener('message', ({ data }) => {
      const m = JSON.parse(data);
      if (m.id) {
        waiting.get(m.id)?.(m.result ?? { error: m.error });
        waiting.delete(m.id);
      } else if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push(m.params.entry.text);
      else if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
    });
    const send = (method, params = {}) => new Promise((done) => {
      waiting.set(++id, done);
      socket.send(JSON.stringify({ id, method, params }));
    });
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await send(`${domain}.enable`);
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
    const open = (query) => send('Page.navigate', { url: query.startsWith('file:') ? query : `http://localhost:${port}/${query}` });
    const picture = async (quality = 90) => Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality })).data, 'base64');
    await wait(300);
    return { send, evaluate, open, picture, close, wait, problems, requests };
  } catch (err) {
    await close();
    throw err;
  }
}
