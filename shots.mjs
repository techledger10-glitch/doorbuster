#!/usr/bin/env node
// Doorbuster's screenshot taker (Node 22, standard library only). It starts a static server for app/,
// drives headless Chromium at /usr/bin/chromium with --screenshot, and writes four real renders of the
// site into screenshots/ plus shots.json describing the views:
//
//   1-deals.png     1280x800  the list with the controls and many cards
//   2-filtered.png  1280x800  a search term, a category chip and a minimum discount applied
//   3-deal.png      1280x800  the detail page of the biggest discount
//   4-phone.png     390x844  the list on a phone
//
// Each PNG must stay under 256 KiB with its long side at most 1280 and its short side at least 360;
// the script checks every file after writing it and shrinks the window if one is over.

import { createServer } from 'node:http';
import { closeSync, createReadStream, existsSync, mkdirSync, openSync, readSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const appRoot = resolve(here, 'app');
const shotsDir = resolve(here, 'screenshots');
const CHROMIUM = '/usr/bin/chromium';
const MAX_BYTES = 256 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startServer(port) {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const file = resolve(join(appRoot, normalize(pathname)));
    if (file !== appRoot && !file.startsWith(appRoot + sep)) {
      res.writeHead(403).end();
      return;
    }
    let size;
    try {
      const st = statSync(file);
      if (!st.isFile()) throw new Error('nope');
      size = st.size;
    } catch {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', 'content-length': size });
    createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

function dims(file) {
  const buf = Buffer.alloc(24);
  const fd = openSync(file, 'r');
  readSync(fd, buf, 0, 24, 0);
  closeSync(fd);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

// The deal the detail screenshot shows: the biggest discount on the board, read from the same
// module the site runs.
async function biggestDiscountId() {
  const { DEALS } = await import('./app/data/deals.js');
  return [...DEALS].sort((a, b) => b.discount - a.discount || b.dealScore - a.dealScore)[0].id;
}

function shoot(url, out, width, height) {
  const args = [
    '--headless', '--disable-gpu', '--no-sandbox',
    `--screenshot=${out}`,
    `--window-size=${width},${height}`,
    '--virtual-time-budget=4000',
    url,
  ];
  // Run detached: the screenshot is written before Chromium exits, and this box's Chromium can
  // hang after writing it, so we wait for the file instead of for the process.
  const child = spawn(CHROMIUM, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  const deadline = Date.now() + 60000;
  return new Promise((resolvePromise, reject) => {
    const timer = setInterval(() => {
      if (existsSync(out) && statSync(out).size > 0) {
        clearInterval(timer);
        try { child.kill('SIGKILL'); } catch {}
        resolvePromise();
      } else if (Date.now() > deadline || child.exitCode !== null) {
        clearInterval(timer);
        if (existsSync(out) && statSync(out).size > 0) resolvePromise();
        else reject(new Error(`chromium wrote no screenshot for ${url}\n${stderr.split('\n').filter((l) => !/dbus|UPower|mojo/i.test(l)).slice(-12).join('\n')}`));
      }
    }, 150);
  });
}

async function main() {
  mkdirSync(shotsDir, { recursive: true });
  const port = 8931;
  const server = await startServer(port);
  const base = `http://127.0.0.1:${port}`;
  const dealId = await biggestDiscountId();

  const views = [
    { file: '1-deals.png', url: `${base}/`, width: 1280, height: 800, path: '#/' },
    { file: '2-filtered.png', url: `${base}/?q=macbook&cat=Laptop&min=10`, width: 1280, height: 800, path: '#/', note: 'search "macbook", Laptop chip, 10%+ discount' },
    { file: '3-deal.png', url: `${base}/#/deal/${encodeURIComponent(dealId)}`, width: 1280, height: 800, path: `#/deal/${dealId}`, note: `detail page of the biggest discount on the board (${dealId})` },
    { file: '4-phone.png', url: `${base}/`, width: 390, height: 844, path: '#/', note: 'the list at a phone size' },
  ];

  const shotsJson = [];
  for (const view of views) {
    const out = join(shotsDir, view.file);
    let { width, height } = view;
    for (let attempt = 0; attempt < 3; attempt++) {
      await shoot(view.url, out, width, height);
      const size = statSync(out).size;
      const d = dims(out);
      console.log(`${view.file}: ${d.width}x${d.height}, ${(size / 1024).toFixed(1)} KiB`);
      const okSize = size <= MAX_BYTES;
      const okLong = Math.max(d.width, d.height) <= 1280;
      const okShort = Math.min(d.width, d.height) >= 360;
      if (okSize && okLong && okShort) break;
      if (!okSize && attempt < 2) {
        // shrink the window a little and retake: fewer pixels, smaller PNG
        width = Math.max(360, Math.round(width * 0.85));
        height = Math.max(360, Math.round(height * 0.85));
        console.log(`  over the size or dimension limits, retaking at ${width}x${height}`);
      } else if (!okSize) {
        console.error(`${view.file} is still ${size} bytes after retakes`);
        process.exitCode = 1;
        break;
      } else break;
    }
    shotsJson.push({
      file: view.file,
      path: view.path,
      viewport: { width: view.width, height: view.height },
      ...(view.note ? { note: view.note } : {}),
    });
  }

  writeFileSync(join(here, 'shots.json'), JSON.stringify(shotsJson, null, 2) + '\n');
  console.log('wrote shots.json');
  server.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
