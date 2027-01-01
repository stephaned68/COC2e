// build.mjs
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';

const ASTRO_DIST = 'dist';
const OUT_DIR = 'dist-roll20';
const SHEET_NAME = 'coc2e';

console.log('1. Compilation des composants Astro...');
execSync('npx astro build', { stdio: 'inherit' });

console.log('2. Bundling des Sheet Workers TypeScript...');
const workerResult = await esbuild.build({
  entryPoints: ['src/workers/index.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2020',
  charset: 'ascii', // <-- Évite tout plantage UTF-8 du parseur Roll20 dans <script type="text/worker">
});
const workerCode = workerResult.outputFiles[0].text;

console.log('3. Extraction et nettoyage HTML / CSS pour Roll20...');
const rawHtml = fs.readFileSync(path.join(ASTRO_DIST, 'index.html'), 'utf-8');

// Supprime <!DOCTYPE html>, <html>, <head>...</head>, <body>, </body>, </html>
let cleanHtml = rawHtml
  .replace(/<!DOCTYPE[^>]*>/gi, '')
  .replace(/<head>[\s\S]*?<\/head>/gi, '')
  .replace(/<link[^>]*>/gi, '')
  .replace(/<\/?(html|body)[^>]*>/gi, '')
  .replace(/\sdata-astro-[a-z0-9-]+(?:="[^"]*")?/gi, '')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, (pair) => `&#x${pair.codePointAt(0).toString(16)};`)
  .replace(/[\u0080-\uFFFF]/g, (ch) => `&#x${ch.charCodeAt(0).toString(16)};`)
  .trim();

// Injection du Sheet Worker compilé à la fin du HTML
const finalHtml = `${cleanHtml}\n\n<script type="text/worker">\n${workerCode}\n</script>\n`;

// Fusion des CSS générés par Astro et suppression des sélecteurs [data-astro-cid-*] éventuels
const astroAssetsDir = path.join(ASTRO_DIST, '_astro');
const cssHeader = [
  `@import url('https://fonts.googleapis.com/css?family=Montserrat&display=swap');`,
  `@import url('https://fonts.googleapis.com/css?family=Material+Icons&display=swap');`
].join('\n');
let rawCss = '';
if (fs.existsSync(astroAssetsDir)) {
  const cssFiles = fs.readdirSync(astroAssetsDir).filter((f) => f.endsWith('.css'));
   rawCss = cssFiles
    .map((file) => fs.readFileSync(path.join(astroAssetsDir, file), 'utf-8'))
    .join('\n')
    .replace(/@charset\s+["'][^"']+["'];\s*/gi, '') // <-- Supprime @charset "UTF-8"; rejeté par Roll20
    .replace(/\[data-astro-cid-[^\]]+\]/g, '')
    .trim();
}
const finalCss = `${cssHeader}\n\n${rawCss}`;

const toUnixLF = (content) => content.replace(/\r\n/g, '\n');

// Écriture des fichiers finaux pour Roll20
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, `${SHEET_NAME}.html`), toUnixLF(finalHtml), 'utf-8');
fs.writeFileSync(path.join(OUT_DIR, `${SHEET_NAME}.css`), toUnixLF(finalCss), 'utf-8');

// sheet.json
import { CHANGELOG } from './src/data/coc2e.ts';
const version = CHANGELOG[0].version;
const date = CHANGELOG[0].date;

const sheetJsonPath = path.resolve('dist-roll20/sheet.json');

if (fs.existsSync(sheetJsonPath)) {
  const sheetJson = JSON.parse(fs.readFileSync(sheetJsonPath, 'utf-8'));
  const footerLine = `Version ${version} (${date})`;

  // Supprime l'ancienne mention si elle existe déjà pour éviter les doublons
  const cleanInstructions = (sheetJson.instructions || '').replace(
    /Version\s*[^\n]+$/i,
    ''
  ).trim();

  sheetJson.instructions = `${cleanInstructions} ${footerLine}`;

  // Écriture en UTF-8 avec fins de ligne LF (\n)
  const output = JSON.stringify(sheetJson, null, 2).replace(/\r\n/g, '\n') + '\n';
  fs.writeFileSync(sheetJsonPath, output, 'utf-8');
  console.log(`✅ sheet.json mis à jour : Version ${version} (${date})`);
}

// README.md
const README = 'README.md';
const readme = fs.readFileSync('src/' + README, 'utf-8').split('\n');
readme[readme.length - 1] = `v${version}` + readme[readme.length - 1];
readme.push('');
readme.push('## Notes de version');
CHANGELOG.forEach((change) => {
  readme.push('');
  readme.push(`### Version _${change.version}_ (${change.date})`);
  readme.push('');
  ['pc', 'npc'].forEach((sheet) => {
    readme.push(`- Fiche de ${({ pc: 'PJ', npc: 'PNJ' })[sheet]}`);
    change.changes[sheet].forEach((cl) => readme.push('  - ' + cl));
  });
  change.changes.all.forEach((cl) => readme.push('- ' + cl));
});
fs.writeFileSync(README, readme.join('\n'), 'utf-8');
console.log(`✅ ${README} mis à jour`);

console.log(`✅ Build terminé : ${OUT_DIR}/${SHEET_NAME}.html et ${OUT_DIR}/${SHEET_NAME}.css`);
