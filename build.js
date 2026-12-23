// Puts src/viewer.html and its scripts into one file, index.html, so it also works when opened straight from disk.
//   node build.js
const fs = require('fs'), path = require('path'), here = f => path.join(__dirname, f);
const page = fs.readFileSync(here('src/viewer.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (m, f) => '<script>\n' + fs.readFileSync(here(f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
fs.writeFileSync(here('index.html'), page); console.log('index.html', (page.length / 1024).toFixed(0) + ' KB');
