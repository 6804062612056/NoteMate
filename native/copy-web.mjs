// Copies the web app (the repo root) into www/, which Capacitor puts inside the app,
// then adds the app-only helper (web-extra/native.js) and Capacitor's own script to that copy.
// The website itself is not changed by this; run it before every `cap sync` (npm run sync).
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url), www = new URL('./www/', import.meta.url), here = new URL('./', import.meta.url);
rmSync(www, { recursive: true, force: true }); mkdirSync(www);
for (const f of ['index.html', 'privacy.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'css', 'js', 'vendor'])
  cpSync(new URL(f, root), new URL(f, www), { recursive: true });
cpSync(new URL('node_modules/@capacitor/core/dist/index.js', here), new URL('vendor/capacitor-core.js', www));
cpSync(new URL('node_modules/@capacitor/core/LICENSE', here), new URL('vendor/LICENSE-capacitor', www));
cpSync(new URL('web-extra/native.js', here), new URL('native.js', www));
const page = new URL('index.html', www), html = readFileSync(page, 'utf8');
if (!html.includes('<script type="module">')) throw new Error('index.html changed: put <script src="native.js"></script> before the app script by hand');
writeFileSync(page, html.replace('<script type="module">', '<script src="native.js"></script>\n<script type="module">'));
console.log('web app copied to native/www');
