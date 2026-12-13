import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const files = ['.agents/system/capabilities.json', '.agents/system/features.json'];
for (const file of files) {
  const value = JSON.parse(await readFile(resolve(root, file), 'utf8'));
  if (value.schema !== 1) throw new Error(`${file}: unsupported schema`);
  if (file.includes('capabilities') && !Array.isArray(value.capabilities)) throw new Error(`${file}: capabilities missing`);
  if (file.includes('features') && !Array.isArray(value.features)) throw new Error(`${file}: features missing`);
}
const version = JSON.parse(await readFile(resolve(root, 'web/version.json'), 'utf8'));
if (version.version !== '6.4.2' || version.versionCode !== 35) throw new Error(`release metadata mismatch: ${JSON.stringify(version)}`);
console.log(JSON.stringify({ok:true, manifests:files.length, release:version}, null, 2));
