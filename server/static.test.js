import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { serveStatic } from './static.js';

test('Extracted Ogg game effects retain their bytes and audio MIME type',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'game11-ogg-')),bytes=Buffer.from('OggS-native-effect');fs.writeFileSync(path.join(root,'coin.ogg'),bytes);
  const server=http.createServer((req,res)=>serveStatic(req,res,root,'/coin.ogg'));await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{const response=await fetch(`http://127.0.0.1:${server.address().port}/coin.ogg`);assert.equal(response.headers.get('content-type'),'audio/ogg');assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);}finally{await new Promise(r=>server.close(r));fs.rmSync(root,{recursive:true});}
});

test('Local hosting supports complete, HEAD and resumable APK downloads', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'game11-static-'));
  fs.writeFileSync(path.join(root, 'game11.apk'), '0123456789');
  const server = http.createServer((req, res) => serveStatic(req, res, root, new URL(req.url, 'http://localhost').pathname));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/game11.apk`;
  try {
    const full = await fetch(url);
    assert.equal(await full.text(), '0123456789');
    assert.equal(full.headers.get('content-type'), 'application/vnd.android.package-archive');
    const head = await fetch(url, { method: 'HEAD' });
    assert.equal(head.headers.get('content-length'), '10');
    assert.equal(await head.text(), '');
    for (const [range, expected] of [['bytes=3-5', '345'], ['bytes=8-', '89'], ['bytes=-2', '89']]) {
      const part = await fetch(url, { headers: { Range: range } });
      assert.equal(part.status, 206);
      assert.equal(await part.text(), expected);
    }
    for (const range of ['bytes=10-', 'bytes=-0', 'bytes=-', 'bytes=4-2', 'bytes=0-1,3-4']) {
      const invalid = await fetch(url, { headers: { Range: range } });
      assert.equal(invalid.status, 416);
      await invalid.text();
    }
    const stale = await fetch(url, { headers: { Range: 'bytes=3-', 'If-Range': 'outdated' } });
    assert.equal(stale.status, 200);
    assert.equal(await stale.text(), '0123456789');
    const escape = await fetch(url.replace('game11.apk', '..%5Csecret'));
    assert.equal(escape.status, 404);
    await escape.text();
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(root, { recursive: true });
  }
});


test('Pool practice permits only same-origin or native embedding, without broadening other pages',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'game11-pool-'));
  for(const name of ['pool-practice.html','palace-practice.html','index.html'])fs.writeFileSync(path.join(root,name),'<!doctype html>');
  const server=http.createServer((req,res)=>serveStatic(req,res,root,new URL(req.url,'http://localhost').pathname));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{
    const base='http://127.0.0.1:'+server.address().port;
    for(const name of ['pool-practice.html','palace-practice.html']){
      const response=await fetch(base+'/'+name);
      assert.equal(response.status,200);
      assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'self' https:\/\/app\.game11\.local/);
      await response.text();
    }
    const normal=await fetch(base+'/index.html');
    assert.match(normal.headers.get('content-security-policy'),/frame-ancestors 'none'/);await normal.text();
  }finally{await new Promise(r=>server.close(r));fs.rmSync(root,{recursive:true});}
});
