import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

// Observe each dispatch in jsdom's parser without changing its state transitions.
const dispatch = 'const ret = this[`parse ${this.state}`](c, cStr);';
const observe = `
    const observer = module.exports.observer;
    const state = this.state;
    const pointer = this.pointer;
    ${dispatch}
    if (observer) observer(this, state, pointer, ret === failure);`;
const trace = {
  name: 'observe-dispatch',
  setup(builder) {
    builder.onLoad({ filter: /whatwg-url[\\/]lib[\\/]url-state-machine\.js$/ }, async ({ path }) => {
      const source = await readFile(path, 'utf8');
      if (source.split(dispatch).length !== 2) throw Error('Review URL parser instrumentation');
      return { contents: source.replace(dispatch, observe), loader: 'js' };
    });
  }
};
await build({
  entryPoints: ['parser.cjs'],
  outfile: '../../site/parser.js',
  bundle: true, minify: true, target: 'es2024', globalName: 'URLParser',
  plugins: [trace],
  banner: { js: '/* Built from parser.cjs and whatwg-url 17.3.0. See licenses.txt. */' }
});
const licenses = ['whatwg-url/LICENSE.txt', 'tr46/LICENSE.md', 'punycode/LICENSE-MIT.txt', '@exodus/bytes/LICENSE'];
const files = await Promise.all(licenses.map(async path => path + '\n\n' + await readFile('node_modules/' + path, 'utf8')));
await writeFile('../../site/licenses.txt', files.join('\n\n'));
