#!/usr/bin/env node
'use strict';
/*
 * Post-deploy smoke test against the LIVE site.
 *
 * verify-deploy.js checks the artifact; this checks what the CDN actually
 * serves. GitHub Pages rebuilds gh-pages asynchronously and caches assets, so a
 * fresh deploy can take a minute or two to appear — hence the polling. The job
 * fails only if the expected build is still not live when the budget runs out.
 *
 * Usage: node scripts/verify-live.js            (defaults to https://llewellyn.top)
 *        SITE_URL=http://127.0.0.1:8765 node scripts/verify-live.js
 */
const crypto = require('crypto');

const BASE = (process.env.SITE_URL || 'https://llewellyn.top').replace(/\/+$/, '');
const BUDGET_MS = Number(process.env.LIVE_TIMEOUT_MS || 480000);
const INTERVAL_MS = Number(process.env.LIVE_INTERVAL_MS || 15000);

const hashOf = (buf) => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);

async function get(path, opts) {
  const o = opts || {};
  const url = BASE + path + (o.bust ? (path.includes('?') ? '&' : '?') + 't=' + Date.now() : '');
  const res = await fetch(url, {
    redirect: 'follow',
    headers: { 'cache-control': 'no-cache', 'user-agent': 'dsh-verify-live' },
  });
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, type: res.headers.get('content-type') || '', buf, text: () => buf.toString('utf8') };
}

async function attempt() {
  const problems = [];
  let version = '';

  const home = await get('/index.html', { bust: true });
  if (home.status !== 200) problems.push('/index.html -> ' + home.status);
  const html = home.text();
  const m = html.match(/assets\/css\/platform\.css\?v=([0-9a-f]{10})/);
  if (!m) problems.push('/index.html has no fingerprinted platform.css');

  if (m) {
    version = m[1];
    const css = await get('/assets/css/platform.css');
    if (css.status !== 200) problems.push('platform.css -> ' + css.status);
    else if (hashOf(css.buf) !== m[1]) {
      problems.push('platform.css hash ' + hashOf(css.buf) + ' != html ' + m[1]);
    }
  }

  const font = await get('/fonts/asfalto-grunge/asfalto-cn-grunge-narrow-subset.woff2');
  if (font.status !== 200) problems.push('heading font -> ' + font.status);
  else if (font.buf.subarray(0, 4).toString('latin1') !== 'wOF2') problems.push('heading font is not woff2');

  const software = await get('/software/index.html', { bust: true });
  if (software.status !== 200 || !software.text().includes('软件库')) problems.push('/software/ looks wrong');

  const game = await get('/games/2048/index.html', { bust: true });
  if (game.status !== 200 || !game.text().includes('2048')) problems.push('/games/2048/ missing');

  const blog = await get('/blog/index.html', { bust: true });
  if (blog.status !== 200) problems.push('/blog/ -> ' + blog.status);
  else if (!blog.text().includes('返回主站')) problems.push('/blog/ has no link back to the site');

  return { problems, version };
}

(async () => {
  const started = Date.now();
  let last = [];
  for (let round = 1; ; round++) {
    try {
      const result = await attempt();
      last = result.problems;
      if (!last.length) {
        console.log('[live] OK — ' + BASE + ' is serving platform.css?v=' + result.version);
        process.exit(0);
      }
    } catch (e) {
      last = ['fetch failed: ' + e.message];
    }
    const left = BUDGET_MS - (Date.now() - started);
    if (left <= 0) {
      console.log('[live] FAIL after ' + Math.round((Date.now() - started) / 1000) + 's');
      for (const p of last) console.log('  - ' + p);
      process.exit(1);
    }
    console.log('[live] round ' + round + ': ' + last.join('; ') + ' — retrying in ' + Math.round(INTERVAL_MS / 1000) + 's');
    await new Promise((r) => setTimeout(r, Math.min(INTERVAL_MS, left)));
  }
})();
