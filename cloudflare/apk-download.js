const legacyApkPath = '/downloads/game11.apk';
const versionedApkPath = /^\/downloads\/(Game11-\d+\.\d+\.\d+\.apk)$/;
const downloadsOrigin = 'https://game11-downloads.game11.workers.dev';
const downloadError = (status, message, headers = {}) => new Response(message, {
  status, headers: { 'Cache-Control': 'no-store', ...headers },
});
const methodNotAllowed = () => downloadError(405, 'Method not allowed', { Allow: 'GET, HEAD' });

export async function apkDownload(request, bucket) {
  const path = new URL(request.url).pathname;
  const filename = path === legacyApkPath ? 'Game11.apk' : versionedApkPath.exec(path)?.[1];
  if (!filename) return downloadError(404, 'Not found');
  if (!['GET', 'HEAD'].includes(request.method)) return methodNotAllowed();
  if (!bucket) return downloadError(503, 'APK storage is not configured');
  const key = path.slice(1);
  const meta = await bucket.head(key);
  if (!meta) return downloadError(404, 'APK release is not available yet');
  const headers = new Headers({
    'Content-Type': 'application/vnd.android.package-archive',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store, no-transform', 'Accept-Ranges': 'bytes',
    ETag: meta.httpEtag, 'Last-Modified': meta.uploaded.toUTCString(),
    'X-Content-Type-Options': 'nosniff',
  });
  let range;
  const value = request.headers.get('Range');
  const ifRange = request.headers.get('If-Range');
  if (request.method === 'GET' && value && (!ifRange || ifRange === meta.httpEtag || ifRange === meta.uploaded.toUTCString())) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(value);
    if (!match || !(match[1] || match[2])) return downloadError(416, 'Invalid byte range', { 'Content-Range': `bytes */${meta.size}` });
    const start = match[1] ? Number(match[1]) : Math.max(0, meta.size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(Number(match[2]), meta.size - 1) : meta.size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= meta.size) return downloadError(416, 'Unsatisfiable byte range', { 'Content-Range': `bytes */${meta.size}` });
    range = { offset: start, length: end - start + 1 };
    headers.set('Content-Range', `bytes ${start}-${end}/${meta.size}`);
  }
  headers.set('Content-Length', String(range?.length ?? meta.size));
  if (request.method === 'HEAD') return new Response(null, { headers });
  const object = await bucket.get(key, { ...(range ? { range } : {}), onlyIf: { etagMatches: meta.etag } });
  if (!object) return downloadError(404, 'APK release is not available yet');
  if (!object.body) return downloadError(412, 'Release changed; restart the download');
  return new Response(object.body, { status: range ? 206 : 200, headers });
}

export function redirectApkDownload(request) {
  if (!['GET', 'HEAD'].includes(request.method)) return methodNotAllowed();
  return new Response(null, { status: 302, headers: {
    Location: `${downloadsOrigin}${legacyApkPath}`,
    'Cache-Control': 'no-store',
  } });
}
