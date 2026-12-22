import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The three static pages: / (mode chooser), /dino/ and /puzzle/. These are
// plain HTML, so the guards are file-level: the chooser follows LND-1..3, and
// every page's script entry actually exists (a typo here would build fine and
// ship a blank page).

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

const landing = read('index.html');
const body = landing.slice(landing.indexOf('<body>'));

describe('landing chooser (LND-1..3)', () => {
  it('links to the two modes, each with a screen-reader name', () => {
    expect(landing).toMatch(/<a class="mode-btn" href="\/dino\/" aria-label="[^"]+"/);
    expect(landing).toMatch(/<a class="mode-btn" href="\/puzzle\/" aria-label="[^"]+"/);
    expect(body.match(/class="mode-btn"/g)).toHaveLength(2);
  });

  it('shows no visible words — icons only (LND-1a)', () => {
    const visible = body
      .replace(/<svg[\s\S]*?<\/svg>/g, '') // the 1/2/3 on the blocks is icon content
      .replace(/<[^>]*>/g, '')
      .trim();
    expect(visible).toBe('');
  });

  it('has no gating, scripts, storage or cookies — shown fresh every visit (LND-2/LND-3)', () => {
    expect(landing).not.toMatch(/<script/i);
    expect(landing).not.toMatch(/localStorage|sessionStorage|document\.cookie|<form|<input/i);
  });

  it('the corner mark is decorative (empty alt)', () => {
    expect(landing).toMatch(/<img src="\/icon-badge\.webp" alt=""/);
  });
});

describe('page entry points', () => {
  it('dino and puzzle pages point at script entries that exist', () => {
    for (const page of ['dino/index.html', 'puzzle/index.html']) {
      const m = read(page).match(/<script type="module" src="(\/src\/[^"]+)"/);
      expect(m, `${page} has no module script`).not.toBeNull();
      expect(existsSync(path.join(root, m![1])), `${page} → ${m![1]} is missing`).toBe(true);
    }
  });

  it('the toddler page keeps its original mount points and now identifies as /dino/', () => {
    const dino = read('dino/index.html');
    for (const id of ['app-root', 'hdr', 'story', 'app']) expect(dino).toContain(`id="${id}"`);
    expect(dino).toContain('src="/src/main.ts"');
    expect(dino).toContain('content="https://cupofiq.com/dino/"');
  });

  it('the puzzle page keeps its mount point', () => {
    expect(read('puzzle/index.html')).toContain('id="pz-root"');
  });

  it('the build lists all three pages', () => {
    const cfg = read('vite.config.ts');
    for (const page of ["'index.html'", "'dino/index.html'", "'puzzle/index.html'"]) expect(cfg).toContain(page);
  });
});
