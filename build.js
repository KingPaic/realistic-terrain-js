// Puts src/viewer.html and its scripts into one file, index.html, so it also works when opened straight from disk.
//   node build.js            the page
//   node build.js --first    the page, and the map that opens first, saved in first-map.js and first-steps.js so that it opens at once
// If the code changes and the saved map is not made again, the page notices and generates the map instead.
const fs = require('fs'), path = require('path'), here = f => path.join(__dirname, f), { createHash } = require('crypto');
const src = fs.readFileSync(here('src/viewer.html'), 'utf8'), mark = createHash('sha1'); for (const f of fs.readdirSync(here('src')).sort()) if (src.includes('"src/' + f + '"')) mark.update(fs.readFileSync(here('src/' + f), 'utf8').replace(/\r/g, '')); const stamp = mark.digest('hex').slice(0, 10);
const page = src.replace("FIRST = ''", () => `FIRST = '${stamp}'`).replace(/<script src="([^"]+)"><\/script>/g, (m, f) => '<script>\n' + fs.readFileSync(here(f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
fs.writeFileSync(here('index.html'), page); console.log('index.html', (page.length / 1024).toFixed(0) + ' KB');
if (process.argv.includes('--first')) {
  const T = require('./src/index.js'), F = require('./src/first.js'), o = { type: 'mountains', seed: 8, size: 'M', steps: true, people: true, economy: true, traffic: 1, density: 1 };   // the same as the page asks for when it opens
  const t = T.generateTerrain({ ...o, people: false, dams: true }); T.settle(t, o); T.economy(t); const s = T.shapes(t, { trees: false }), steps = t.steps; t.steps = [{ ...steps[steps.length - 1], heights: t.heights }];
  for (const [name, v] of [['first-map.js', { t, s }], ['first-steps.js', F.thin(steps.slice(0, -1))]]) { const z = require('zlib').gzipSync(F.pack(v), { level: 9 }); fs.writeFileSync(here(name), `FIRST_FILE('${stamp}','${z.toString('base64')}')\n`); console.log(name, (z.length / 1e6).toFixed(1) + ' MB'); }
}
