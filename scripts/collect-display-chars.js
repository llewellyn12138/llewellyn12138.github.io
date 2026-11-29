#!/usr/bin/env node
'use strict';
/* Prints every character the heading face has to cover: the visible text of
   every page (headings, card titles, labels), the manifest strings that get
   rendered into titles, and the blog post titles listed in blog-latest.json.
   Body copy does not need the face, but including the page text keeps the
   subset stable when a paragraph is promoted into a title.

   Used to rebuild fonts/asfalto-grunge/*.woff2 — see that folder's README. */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');

const pages = [];
(function walk(dir, depth) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (['node_modules', 'dist', 'blog-source', '.git', 'draft', 'Res'].includes(e.name) || e.name[0] === '.') continue;
      if (depth < 2) walk(path.join(dir, e.name), depth + 1);
    } else if (e.name.endsWith('.html')) {
      pages.push(path.join(dir, e.name));
    }
  }
})(root, 0);

const chars = new Set();
for (const file of pages.sort()) {
  const html = fs.readFileSync(file, 'utf8')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&[a-z]+;/gi, ' ');
  for (const ch of html) chars.add(ch);
}
for (const dir of ['software', 'tools', 'games', 'gallery']) {
  const p = path.join(root, dir, 'manifest.json');
  if (!fs.existsSync(p)) continue;
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  const add = (v) => { if (typeof v === 'string') for (const ch of v) chars.add(ch); };
  add(data.title);
  for (const item of data.items || []) { add(item.name); add(item.description); }
  for (const cat of data.categories || []) { add(cat.name); add(cat.desc); }
}
const latestPath = path.join(root, 'blog-latest.json');
if (fs.existsSync(latestPath)) {
  const latest = JSON.parse(fs.readFileSync(latestPath, 'utf8'));
  for (const post of latest.posts || []) { for (const ch of post.title || '') chars.add(ch); }
}
for (let i = 32; i < 127; i++) chars.add(String.fromCharCode(i));
for (const ch of '·、。，：；…—–“”‘’《》！？（）【】「」『』©®™°±×÷≤≥→←↑↓✦✨') chars.add(ch);

process.stdout.write([...chars].sort().join(''));
