#!/usr/bin/env node
'use strict';
/*
 * Adds a content fingerprint to the stylesheet URLs in the built site:
 *   assets/css/platform.css  ->  assets/css/platform.css?v=ab12cd34ef
 *
 * Why: GitHub Pages caches assets for 10 minutes, so a CSS-only change can look
 * "not deployed" for a while — the browser keeps painting the old file. Tying
 * the URL to the file's hash means every CSS edit is a new URL and shows up on
 * the next reload.
 *
 * Runs on dist/ only; the sources keep clean URLs. Idempotent: an existing
 * ?v=... is replaced, never doubled.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const dist = path.resolve(__dirname, '..', 'dist');
const TARGETS = ['assets/css/platform.css', 'assets/css/theme.css'];

function hashOf(rel) {
  const p = path.join(dist, rel);
  if (!fs.existsSync(p)) return null;
  return crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex').slice(0, 10);
}

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      walk(p, out);
    } else if (e.name.endsWith('.html')) {
      out.push(p);
    }
  }
}

const versions = {};
for (const rel of TARGETS) {
  const v = hashOf(rel);
  if (v) versions[rel.split('/').pop()] = v;
}
const names = Object.keys(versions);
if (!names.length) {
  console.log('[cache-bust] no stylesheets found in dist, skipped');
  process.exit(0);
}

const files = [];
walk(dist, files);
let touched = 0;
let rewrites = 0;

for (const file of files) {
  let html = fs.readFileSync(file, 'utf8');
  const before = html;
  for (const name of names) {
    const re = new RegExp('(assets/css/' + name.replace('.', '\\.') + ')(\\?v=[0-9a-f]+)?(?=["\'])', 'g');
    html = html.replace(re, (m, base) => {
      rewrites++;
      return base + '?v=' + versions[name];
    });
  }
  if (html !== before) {
    fs.writeFileSync(file, html);
    touched++;
  }
}

console.log('[cache-bust] ' + names.map((n) => n + '=' + versions[n]).join(', ') +
  ' applied to ' + touched + '/' + files.length + ' html files (' + rewrites + ' links)');
