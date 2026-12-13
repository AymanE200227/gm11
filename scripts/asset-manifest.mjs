import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const web = fileURLToPath(new URL('../web/', import.meta.url));
const files = [];
const localReview=process.argv.includes('--local-review');
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) {
      const relative=path.relative(web, full).replaceAll('\\','/');
      const bytes = fs.readFileSync(full);
      files.push({ path: relative, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
    } else throw Error(`Unsupported asset: ${entry.name}`);
  }
}
for (const folder of ['audio', 'cards', 'images', 'models']) walk(path.join(web, folder));
for(const game of ['gladihoppers','subway-runner','game11-arena'])walk(path.join(web,'games',game));
// The night runner still loads the shared sprinter.
walk(path.join(web,'games/moroccan-rail-runner/assets/character'));
if(localReview)walk(path.join(web,'games','subway-surfers-clone'));
// Store exact Unity bytes in resumable parts. Only the small shell ships in the APK.
const unity = {};
const prefix = 'games/moroccan-rail-runner/unity-sale';
const partSize = 12 * 1024 * 1024;
for (const name of ['SaleTram.data', 'SaleTram.wasm']) {
  const source = path.join(web, prefix, 'Build', name);
  const parts = [];
  const fd = fs.openSync(source, 'r');
  try {
    const buffer = Buffer.allocUnsafe(partSize);
    const length = fs.fstatSync(fd).size;
    if (!length) throw Error('Empty ' + name);
    for (let offset = 0; offset < length; ) {
      const size = fs.readSync(fd, buffer, 0, partSize, offset);
      if (!size) throw Error('Unexpected end of ' + name);
      const sha256 = createHash('sha256').update(buffer.subarray(0, size)).digest('hex');
      const key = prefix + '/android/' + sha256 + '.part';
      if (!files.some(file => file.path === key)) files.push({path:key, size, sha256});
      parts.push(key);
      offset += size;
    }
  } finally {
    fs.closeSync(fd);
  }
  unity[prefix + '/Build/' + name] = parts;
}
const version = createHash('sha256').update(JSON.stringify({files,unity})).digest('hex');
const manifest = { schema: 1, version, totalBytes: files.reduce((sum, f) => sum + f.size, 0), files, unity };
const output = localReview?path.join(web,'../output/subway-original/assets-manifest.local.json'):path.join(web, 'assets-manifest.json');
const content = JSON.stringify(manifest, null, 2) + '\n';
if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== content) fs.writeFileSync(output, content);
console.log(`Resource pack: ${files.length} files, ${(manifest.totalBytes / 1048576).toFixed(2)} MiB, ${version.slice(0,12)}`);
