import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {basename} from 'node:path';
import {fileURLToPath} from 'node:url';

const publicDir = new URL('../public/', import.meta.url);
const webDir = new URL('../dist/web/', import.meta.url);

await rm(webDir, {recursive: true, force: true});
await mkdir(webDir, {recursive: true});
await cp(publicDir, webDir, {
  recursive: true,
  filter: source => !/^bridge\.js(?:\.map)?$/.test(basename(source)),
});

for (const name of ['index.html', 'drill.html', 'daily.html', 'campaign.html']) {
  const page = new URL(name, webDir);
  const source = await readFile(page, 'utf8');
  const standalone = source
    .replace('data-platform="reddit"', 'data-platform="web"')
    .replace('<script type="module" src="./bridge.js"></script>\n', '');
  await writeFile(page, standalone);
}

await cp(new URL('../LICENSE', import.meta.url), new URL('LICENSE', webDir));
console.log('Static browser build: ' + fileURLToPath(webDir));
