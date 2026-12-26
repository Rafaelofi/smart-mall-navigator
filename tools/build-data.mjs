import { readFileSync, writeFileSync } from 'node:fs';
const input = new URL('../mall-data.json', import.meta.url);
const output = new URL('../mall-data.js', import.meta.url);
const data = JSON.parse(readFileSync(input, 'utf8'));
const generated = '// Generated from mall-data.json by tools/build-data.mjs. Do not edit directly.\nconst DATA = ' + JSON.stringify(data) + ';\n';
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8') !== generated) {
    console.error('mall-data.js is out of sync. Run node tools/build-data.mjs.');
    process.exitCode = 1;
  } else console.log('Map data is in sync.');
} else {
  writeFileSync(output, generated);
  console.log('Generated mall-data.js');
}
