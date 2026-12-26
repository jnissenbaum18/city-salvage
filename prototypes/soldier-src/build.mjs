// Builds prototypes/soldier-only.html: the game bundled with Babylon.js into one file that opens offline.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const r = await esbuild.build({ entryPoints: [new URL('main.js', here).pathname.replace(/^\/(\w:)/, '$1')], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync(new URL('page.html', here), 'utf8').replace('/*GAME*/', () => js);
writeFileSync(new URL('../soldier-only.html', here), html);
console.log('wrote soldier-only.html', Math.round(html.length / 1024), 'KB');
