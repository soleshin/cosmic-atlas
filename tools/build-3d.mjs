// src/world3d.src.js 와 three.js 를 묶어 world3d.js 를 만든다. 버전과 target 을 바꾸면 결과가 달라진다.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(p, import.meta.url));
await build({
  entryPoints: [at('../src/world3d.src.js')],
  outfile: at('../world3d.js'),
  bundle: true, minify: true, format: 'iife', target: 'es2019',
  nodePaths: [at('./node_modules')],
  logLevel: 'info',
});
