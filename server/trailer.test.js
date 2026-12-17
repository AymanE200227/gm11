import test from 'node:test';
import assert from 'node:assert/strict';
import { trailerResponse } from '../cloudflare/trailer.js';

const url = 'https://example.test/forty/seals.webm';
function serve(headers, knownSize = true, method = 'GET') {
  return trailerResponse(new Request(url, { method, headers }), {
    fetch: async () => new Response(method === 'HEAD' ? null : '0123456789', {
      headers: { ETag: '"v1"', 'Content-Type': 'video/webm', ...(knownSize && { 'Content-Length': '10' }) }
    })
  });
}
test('trailer player can seek, resume, read the end and fetch the first frame', async () => {
  for (const known of [true, false]) {
    for (const [range, text] of [['0-', '0123456789'], ['2-4','234'], ['-3','789'], ['8-41','89'], ['0-0','0']]) {
      const res = await serve({ Range: 'bytes=' + range, 'If-Range': '"v1"' }, known);
      assert.equal(res.status, 206);
      assert.equal(res.headers.get('Content-Length'), String(text.length));
      assert.equal(res.headers.get('Content-Range'), `bytes ${text[0]}-${text.at(-1)}/10`);
      assert.equal(await res.text(), text);
    }
  }
});
test('trailer declines invalid byte ranges and handles stale versions and metadata', async () => {
  for (const range of ['bytes=10-', 'bytes=-', 'bytes=4-1', 'bytes=-0', 'bytes=1-2,3-4', 'invalid']) {
    const res = await serve({Range: range});
    assert.equal(res.status, 416);
    assert.equal(res.headers.get('Content-Range'), 'bytes */10');
  }
  const res = await serve({ Range:'bytes=1-', 'If-Range':'"v0"' });
  assert.equal(res.status, 200);
  assert.equal(await res.text(), '0123456789');
  const meta = await serve({}, true, 'HEAD');
  assert.equal(meta.headers.get('Accept-Ranges'), 'bytes');
  assert.equal(meta.body, null);
});
