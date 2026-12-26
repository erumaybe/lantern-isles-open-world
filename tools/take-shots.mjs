// Takes the screenshots shots.json lists, in headless Chrome, into screenshots/.
// Run: node tools/take-shots.mjs [--port N] [part of a name ...]   (no names: all of them)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { openBrowser } from './browser.mjs';

const MAX_BYTES = 262144; // the entry's cap for one screenshot
const root = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const port = args[0] === '--port' ? Number(args.splice(0, 2)[1]) : 8080;
const shots = JSON.parse(readFileSync(new URL('shots.json', root), 'utf8')).filter(({ name }) => args.length === 0 || args.some((a) => name.includes(a)));
mkdirSync(new URL('screenshots/', root), { recursive: true });
const page = await openBrowser(port);
try {
  for (const { name, query } of shots) {
    await page.evaluate('window.__shotReady = false');
    await page.open(query);
    let ready = false;
    for (let i = 0; i < 400 && !ready && page.problems.length === 0; i++) {
      await page.wait(100);
      ready = await page.evaluate('window.__shotReady === true');
    }
    if (!ready) throw new Error(`${name}: the scene never came up. ${page.problems.join('\n')}`);
    let quality = 94;
    let image = await page.picture(quality);
    while (image.length > MAX_BYTES && quality > 50) image = await page.picture((quality -= 4));
    writeFileSync(new URL(`screenshots/${name}`, root), image);
    console.log(`${name}  ${image.length} bytes  quality ${quality}`);
  }
  if (page.problems.length > 0) throw new Error(page.problems.join('\n'));
} finally {
  await page.close();
}
