import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apkDownload, redirectApkDownload } from '../cloudflare/apk-download.js';

const meta = { size: 10, etag: 'release1', httpEtag: '"release1"', uploaded: new Date('2026-10-21T00:00:00Z') };
const request = (method = 'GET', headers = {}) => new Request('https://example.com/downloads/game11.apk', { method, headers });
function bucket(expectedKey = 'downloads/game11.apk') {
  return {
    async head(key) { assert.equal(key, expectedKey); return meta; },
    async get(key, options) {
      assert.equal(key, expectedKey);
      assert.equal(options.onlyIf.etagMatches, meta.etag);
      const r = options.range;
      return { ...meta, body: new Response(r ? '0123456789'.slice(r.offset, r.offset + r.length) : '0123456789').body };
    },
  };
}
test('R2 APK route streams full downloads, HEAD and byte ranges', async () => {
  const full = await apkDownload(request(), bucket());
  assert.equal(full.status, 200); assert.equal(await full.text(), '0123456789');
  assert.equal(full.headers.get('content-length'), '10');
  assert.match(full.headers.get('content-disposition'), /attachment/);
  const head = await apkDownload(request('HEAD'), { head: async () => meta, get() { throw Error('HEAD must not fetch body'); } });
  assert.equal(await head.text(), ''); assert.equal(head.headers.get('content-length'), '10');
  for (const [value, text] of [['bytes=2-4', '234'], ['bytes=8-', '89'], ['bytes=-2', '89']]) {
    const part = await apkDownload(request('GET', { Range: value }), bucket());
    assert.equal(part.status, 206); assert.equal(await part.text(), text);
  }
});

test('versioned APK uses its exact R2 key and filename and rejects non-release paths', async () => {
  const key = 'downloads/Game11-6.4.5.apk';
  const response = await apkDownload(new Request(`https://example.com/${key}`), bucket(key));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/vnd.android.package-archive');
  assert.equal(response.headers.get('content-disposition'), 'attachment; filename="Game11-6.4.5.apk"');
  assert.equal(await response.text(), '0123456789');
  const missing = await apkDownload(new Request('https://example.com/downloads/private.apk'), bucket());
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('content-disposition'), null);
});

test('legacy app URL forwards downloads without presenting its empty response as an APK', async () => {
  for (const method of ['GET', 'HEAD']) {
    const redirect = redirectApkDownload(request(method));
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), 'https://game11-downloads.game11.workers.dev/downloads/game11.apk');
    assert.equal(redirect.headers.get('cache-control'), 'no-store');
    assert.equal(redirect.headers.get('content-type'), null);
    assert.equal(redirect.headers.get('content-disposition'), null);
    assert.equal(await redirect.text(), '');
  }
  assert.equal(redirectApkDownload(request('POST')).status, 405);
});
test('R2 downloads reject writes, invalid ranges and changed releases', async () => {
  assert.equal((await apkDownload(request('POST'), bucket())).status, 405);
  assert.equal((await apkDownload(request(), null)).status, 503);
  assert.equal((await apkDownload(request(), { head: async () => null })).status, 404);
  for (const value of ['bytes=-', 'bytes=-0', 'bytes=10-', 'bytes=5-3', 'bytes=0-1,3-4']) {
    assert.equal((await apkDownload(request('GET', { Range: value }), bucket())).status, 416);
  }
  const changed = await apkDownload(request(), { ...bucket(), get: async () => meta });
  assert.equal(changed.status, 412);
  const stale = await apkDownload(request('GET', { Range: 'bytes=2-', 'If-Range': '"old"' }), bucket());
  assert.equal(stale.status, 200); assert.equal(await stale.text(), '0123456789');
});
