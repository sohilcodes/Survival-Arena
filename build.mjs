import * as esbuild from 'esbuild';
await esbuild.build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020',
  outfile: 'www/js/game.js', loader: { '.jpg': 'dataurl', '.mp3': 'dataurl', '.woff2': 'dataurl' }, logLevel: 'info', legalComments: 'none',
});
